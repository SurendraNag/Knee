// Rigs for the pages that can move (see pose.js): which bones turn where, by how much, and how soft tissue follows.
// Ranges are typical adult active ranges of motion (degrees) and are for illustration; they are listed for doctor review in
// the README.
import * as THREE from 'three';
import { smooth } from './pose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const D = THREE.MathUtils.degToRad;

// ---------- geometry helpers ----------
function pts(mesh) { return mesh.geometry.attributes.position.array; }
function centroid(P) { const c = V(0, 0, 0), n = P.length / 3; for (let i = 0; i < n; i++) { c.x += P[i * 3]; c.y += P[i * 3 + 1]; c.z += P[i * 3 + 2]; } return c.divideScalar(n); }
// main (long) axis of a bone: power iteration on the covariance
function axisOf(P, c, hint) {
  const C = [0, 0, 0, 0, 0, 0, 0, 0, 0], n = P.length / 3;
  for (let i = 0; i < n; i++) { const d = [P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a * 3 + b] += d[a] * d[b]; }
  let v = hint.clone().normalize();
  for (let k = 0; k < 40; k++) { v = V(C[0] * v.x + C[1] * v.y + C[2] * v.z, C[3] * v.x + C[4] * v.y + C[5] * v.z, C[6] * v.x + C[7] * v.y + C[8] * v.z).normalize(); }
  if (v.dot(hint) < 0) v.negate();
  return v;
}
// a long bone as a capsule: ends along its axis, mean radius; caps = centroids of the two end regions
function longBone(mesh, hint) {
  const P = pts(mesh), c = centroid(P), ax = axisOf(P, c, hint), n = P.length / 3;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { const t = (P[i * 3] - c.x) * ax.x + (P[i * 3 + 1] - c.y) * ax.y + (P[i * 3 + 2] - c.z) * ax.z; lo = Math.min(lo, t); hi = Math.max(hi, t); }
  const L = hi - lo, cap = (from, to) => { const s = V(0, 0, 0); let k = 0; for (let i = 0; i < n; i++) { const t = (P[i * 3] - c.x) * ax.x + (P[i * 3 + 1] - c.y) * ax.y + (P[i * 3 + 2] - c.z) * ax.z; if (t >= from && t <= to) { s.x += P[i * 3]; s.y += P[i * 3 + 1]; s.z += P[i * 3 + 2]; k++; } } return s.divideScalar(Math.max(1, k)); };
  let rs = 0; for (let i = 0; i < n; i++) { _d.set(P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z); const t = _d.dot(ax); rs += Math.sqrt(Math.max(0, _d.lengthSq() - t * t)); }
  const r = rs / n;
  const base = cap(lo, lo + Math.min(0.35, L * 0.12)), tip = cap(hi - Math.min(0.35, L * 0.12), hi);
  // the near end of a bone with a rounded head: centre of the head, about one radius in from the tip
  const headTip = c.clone().addScaledVector(ax, hi - r * 0.9), headBase = c.clone().addScaledVector(ax, lo + r * 0.6);
  return { c, ax, lo, hi, L, r, base, tip, headTip, headBase, a: c.clone().addScaledVector(ax, lo + r * 0.5), b: c.clone().addScaledVector(ax, hi - r * 0.5) };
}
const _d = new THREE.Vector3(), _e = new THREE.Vector3();
// distance from a point to a capsule (segment a-b, radius r); negative inside
function capDist(x, y, z, cp) {
  const ax = cp.b.x - cp.a.x, ay = cp.b.y - cp.a.y, az = cp.b.z - cp.a.z, px = x - cp.a.x, py = y - cp.a.y, pz = z - cp.a.z;
  const ll = ax * ax + ay * ay + az * az; let t = ll > 1e-9 ? (px * ax + py * ay + pz * az) / ll : 0; t = Math.max(0, Math.min(1, t));
  const dx = px - ax * t, dy = py - ay * t, dz = pz - az * t; return Math.sqrt(dx * dx + dy * dy + dz * dz) - cp.r;
}
function blob(mesh) { // a small bone as a sphere
  const P = pts(mesh), c = centroid(P), n = P.length / 3; let rs = 0;
  for (let i = 0; i < n; i++) rs += Math.hypot(P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z);
  return { a: c, b: c, r: (rs / n) * 0.85, c };
}
// rotation about an axis through a pivot, as a Matrix4
function turnAbout(pivot, q, out = new THREE.Matrix4()) {
  out.makeRotationFromQuaternion(q);
  const p = pivot.clone().applyQuaternion(q);
  out.elements[12] = pivot.x - p.x; out.elements[13] = pivot.y - p.y; out.elements[14] = pivot.z - p.z;
  return out;
}
const qAx = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);

// ===================== HAND =====================
// right hand frame (hand-structures.js): fingers +Y, palm +Z, thumb side +X, origin at the lunate
const FINGERS = ['index', 'middle', 'ring', 'little'];
// curl at 100 %: knuckle (MCP), middle joint (PIP), end joint (DIP)
const CURL = { mcp: 90, pip: 100, dip: 80 };
const SPREAD = { index: -1, middle: 0, ring: 0.6, little: 1.1 }; // share of the spread angle, + toward the little finger
export const HAND_RANGES = {
  wf: [-70, 80], // wrist: bend back (extension) / bend forward toward the palm (flexion)
  wd: [-30, 20], // wrist: toward the little finger (ulnar deviation) / toward the thumb (radial deviation)
  sp: [0, 20], // spread the fingers (degrees at the little finger)
  to: [0, 1], // thumb across the palm (opposition)
  tb: [0, 1], // bend the thumb: MCP 55, IP 80
  // v0.62 (exercise player): finger joints one at a time, thumb out, forearm turning
  xm: [-0.35, 1], xp: [0, 1], xd: [0, 1], // extra bend added to every finger at the knuckle / middle / end joint (share of a full curl; negative = bent back)
  te: [0, 1], // thumb pulled out and back, away from the palm (extension and abduction, about 40 degrees)
  fr: [0, 170], // forearm turned palm down (pronation, degrees from palm forward, as in the model)
};
const THUMB = { mcp: 55, ip: 80 };

const handRig = {
  build(meshes) {
    const has = (id) => !!meshes[id];
    const up = V(0, 1, 0), palm = V(0, 0, 1);
    const segs = [];
    const seg = (name, parent, pivot) => { segs.push({ name, parent: parent === null ? -1 : segs.findIndex((s) => s.name === parent), pivot: pivot.clone(), local: new THREE.Matrix4() }); return segs.length - 1; };
    // wrist: radiocarpal joint at the lunate, midcarpal joint at the head of the capitate; each takes about half of the motion
    const lun = blob(meshes.lunate), cap = longBone(meshes.capitate, up);
    const rc = lun.c.clone().add(V(0, -0.15, 0)), mid = cap.headBase.clone();
    seg('forearm', null, V(0, -10, 0));
    seg('proxrow', 'forearm', rc);
    seg('hand', 'proxrow', mid);
    // fingers: joint centres in the head of the bone before each joint
    const F = {};
    FINGERS.forEach((f, k) => {
      const mc = longBone(meshes[`metacarpal_${k + 2}`], up);
      const pr = longBone(meshes[`${f}_proximal`], up), md = longBone(meshes[`${f}_middle`], pr.ax), ds = longBone(meshes[`${f}_distal`], md.ax);
      const mcp = mc.headTip.clone().lerp(pr.headBase, 0.25), pip = pr.headTip.clone().lerp(md.headBase, 0.2), dip = md.headTip.clone().lerp(ds.headBase, 0.2);
      F[f] = { mc, pr, md, ds, mcp, pip, dip };
      seg(`${f}1`, 'hand', mcp); seg(`${f}2`, `${f}1`, pip); seg(`${f}3`, `${f}2`, dip);
    });
    // thumb: CMC (saddle joint at the trapezium), MCP and IP
    const m1 = longBone(meshes.metacarpal_1, V(0.6, 0.6, 0.5)), t1 = longBone(meshes.thumb_proximal, m1.ax), t2 = longBone(meshes.thumb_distal, t1.ax);
    const cmc = m1.base.clone().addScaledVector(m1.ax, -0.15), tmcp = m1.headTip.clone().lerp(t1.headBase, 0.25), tip = t1.headTip.clone().lerp(t2.headBase, 0.2);
    seg('thumb1', 'hand', cmc); seg('thumb2', 'thumb1', tmcp); seg('thumb3', 'thumb2', tip);

    // flexion axes: across each finger bone, so that a positive turn brings the finger toward the palm
    const flexAxis = (dir, n = palm) => dir.clone().cross(n).normalize();
    for (const f of FINGERS) { const q = F[f]; q.a1 = flexAxis(q.pr.ax); q.a2 = flexAxis(q.md.ax); q.a3 = flexAxis(q.ds.ax); q.n1 = q.a1.clone().cross(q.pr.ax).normalize(); }
    // the thumb pad faces the palm and the index finger: thumb flexion turns toward it
    const pad = V(-1, 0.1, 0.55).normalize();
    const padOf = (ax) => pad.clone().addScaledVector(ax, -pad.dot(ax)).normalize();
    const ta2 = flexAxis(t1.ax, padOf(t1.ax)), ta3 = flexAxis(t2.ax, padOf(t2.ax));
    // opposition: the thumb metacarpal swings across the palm toward the little finger and turns its pad to face the fingers
    const target = F.ring.mcp.clone().lerp(F.little.mcp, 0.5).add(V(0, -1.2, 1.6));
    const toT = target.clone().sub(cmc).normalize();
    const oppAxis = m1.ax.clone().cross(toT).normalize(), oppAngle = Math.acos(Math.min(1, m1.ax.dot(toT))) * 0.62;

    // capsules for binding soft tissue: which segment's bones is a point nearest to
    const caps = segs.map(() => []);
    const S = (n) => segs.findIndex((s) => s.name === n);
    const longCap = (lb) => ({ a: lb.a, b: lb.b, r: lb.r });
    caps[S('forearm')].push(longCap(longBone(meshes.radius, up)), longCap(longBone(meshes.ulna, up)));
    for (const id of ['scaphoid', 'lunate', 'triquetrum', 'pisiform']) if (has(id)) caps[S('proxrow')].push(blob(meshes[id]));
    for (const id of ['trapezium', 'trapezoid', 'capitate', 'hamate']) if (has(id)) caps[S('hand')].push(blob(meshes[id]));
    for (let k = 2; k <= 5; k++) caps[S('hand')].push(longCap(longBone(meshes[`metacarpal_${k}`], up)));
    FINGERS.forEach((f) => { caps[S(`${f}1`)].push(longCap(F[f].pr)); caps[S(`${f}2`)].push(longCap(F[f].md)); caps[S(`${f}3`)].push(longCap(F[f].ds)); });
    caps[S('thumb1')].push(longCap(m1)); caps[S('thumb2')].push(longCap(t1)); caps[S('thumb3')].push(longCap(t2));
    // each joint's direction (proximal -> distal), for blending across it
    const dirs = segs.map(() => up.clone());
    FINGERS.forEach((f) => { dirs[S(`${f}1`)] = F[f].pr.ax; dirs[S(`${f}2`)] = F[f].md.ax; dirs[S(`${f}3`)] = F[f].ds.ax; });
    dirs[S('thumb1')] = m1.ax; dirs[S('thumb2')] = t1.ax; dirs[S('thumb3')] = t2.ax;
    const children = segs.map((_, i) => segs.map((s, j) => (s.parent === i ? j : -1)).filter((j) => j >= 0));
    const HAND = S('hand'), FORE = S('forearm'), PROX = S('proxrow');
    const RIGID = { radius: 'forearm', ulna: 'forearm', scaphoid: 'proxrow', lunate: 'proxrow', triquetrum: 'proxrow', pisiform: 'proxrow', trapezium: 'hand', trapezoid: 'hand', capitate: 'hand', hamate: 'hand', metacarpal_1: 'thumb1', thumb_proximal: 'thumb2', thumb_distal: 'thumb3' };
    for (let k = 2; k <= 5; k++) RIGID[`metacarpal_${k}`] = 'hand';
    FINGERS.forEach((f) => { RIGID[`${f}_proximal`] = `${f}1`; RIGID[`${f}_middle`] = `${f}2`; RIGID[`${f}_distal`] = `${f}3`; });
    const wristP = rc.clone().lerp(mid, 0.5);

    // blend widths (cm) by tissue: cartilage stays with its own bone, skin bends smoothly
    const R = { skin: [1.0, 0.55, 1.6, 0.25], muscle: [0.8, 0.45, 1.3, 0.2], cartilage: [0.06, 0.06, 0.06, 0.02] }; // [knuckle, finger joints, thumb base, mix between neighbours]
    const isFingerJoint = (s) => /[23]$/.test(segs[s].name);
    const T1 = S('thumb1'), sig = (x) => 1 / (1 + Math.exp(-x));
    // the web space between the thumb and the index finger: a plane through the thumb base, halfway between the two; points on
    // the thumb's side of it follow the thumb (by depth alike, so the skin and what lies under it move together)
    const webN = tmcp.clone().sub(cmc).normalize().sub(F.index.mcp.clone().sub(cmc).normalize()).normalize();
    const dSeg = (s, x, y, z) => { let d = Infinity; for (const cp of caps[s]) d = Math.min(d, capDist(x, y, z, cp)); return d; };
    const along = (s, x, y, z) => { const p = segs[s].pivot; return (x - p.x) * dirs[s].x + (y - p.y) * dirs[s].y + (z - p.z) * dirs[s].z; };
    // a point near segment s: which pair of segments it follows, and how far (blending across the joints at either end)
    function chain(s, x, y, z, w) {
      if (s === HAND || s === PROX || s === FORE) {
        if (s === HAND) { // does a finger start here?
          let best = -1, bd = Infinity;
          for (const c of children[HAND]) if (c !== T1) { const d = capDist(x, y, z, caps[c][0]); if (d < bd) { bd = d; best = c; } }
          const f = smooth(along(best, x, y, z), -w[0], w[0]);
          if (f > 0) return [HAND, best, f];
        }
        return [FORE, HAND, smooth(y - wristP.y, -1.9, 1.3)]; // the wrist
      }
      for (const c of children[s]) { const f = smooth(along(c, x, y, z), -w[1], w[1]); if (f > 0) return [s, c, f]; }
      if (s === T1) return [T1, T1, 1]; // the thumb base is blended in soft() below
      const f = smooth(along(s, x, y, z), -(isFingerJoint(s) ? w[1] : w[0]), isFingerJoint(s) ? w[1] : w[0]);
      return f >= 1 ? [s, s, 1] : [segs[s].parent, s, f];
    }
    const defaults = { wf: 0, wd: 0, c: [0, 0, 0, 0], sp: 0, to: 0, tb: 0, xm: 0, xp: 0, xd: 0, te: 0, fr: 0 };
    // the forearm's long axis (the whole forearm turns about it: in this model the radius does not cross the ulna)
    const rad = longBone(meshes.radius, up), uln = longBone(meshes.ulna, up), foreP = rad.a.clone().add(rad.b).add(uln.a).add(uln.b).multiplyScalar(0.25);
    const dist = new Float64Array(segs.length);
    return {
      segs, defaults,
      rigid(id) { return RIGID[id]; },
      soft(id, x, y, z, info) {
        const kind = info.kind;
        const w = kind === 'cartilage' ? R.cartilage : R.skin; // everything under the skin bends with it, so nothing pokes through
        if (y < -3.5) return [FORE, FORE, 1];
        // nearest segment of the thumb and nearest two of the rest of the hand (the second is not the first one's parent
        // or child: blending along a finger is done by chain())
        let s1 = -1, d1 = Infinity, s2 = -1, d2 = Infinity, sT = -1, dT = Infinity;
        for (let s = 0; s < segs.length; s++) { const d = dist[s] = dSeg(s, x, y, z); if (s >= T1) { if (d < dT) { sT = s; dT = d; } } else if (d < d1) { s1 = s; d1 = d; } }
        if (kind === 'cartilage') return dT < d1 ? [sT, sT, 1] : [s1, s1, 1];
        let dF = Infinity; for (let s = HAND + 1; s < T1; s++) dF = Math.min(dF, dist[s]);
        for (let s = 0; s < T1; s++) if (s !== s1 && segs[s].parent !== s1 && segs[s1].parent !== s && dist[s] < d2) { s2 = s; d2 = dist[s]; }
        let b = chain(s1, x, y, z, w);
        const mix = s2 < 0 ? 0 : sig((d1 - d2) / w[3]);
        if (mix > 0.01) b = [...b, ...chain(s2, x, y, z, w), mix];
        // the thumb: by the side of the web-space plane the point is on, blended over about a centimetre
        const wT = sig(((x - cmc.x) * webN.x + (y - cmc.y) * webN.y + (z - cmc.z) * webN.z) / 0.55) * smooth(along(T1, x, y, z), -w[2], w[2] * 0.6)
          * sig((dF - dT) / 0.5); // not the fingers themselves
        if (wT < 0.01) return b;
        const bT = chain(sT, x, y, z, w);
        if (wT > 0.99) return bT;
        const fullHand = b.length === 3 && b[2] >= 0.999 && b[1] === HAND;
        if (fullHand && bT[0] === T1 && bT[1] === T1) return [HAND, T1, wT]; // turn part of the way (no shrinking)
        return [...b.slice(0, 3), ...bT, wT];
      },
      locals(v) {
        for (const s of segs) s.local.identity();
        if (v.fr) turnAbout(foreP, qAx(up, -D(v.fr)), segs[FORE].local);
        // wrist: half at each row
        const qw = qAx(V(1, 0, 0), D(v.wf)).multiply(qAx(V(0, 0, 1), -D(v.wd)));
        const half = new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), qw, 0.5);
        turnAbout(segs[PROX].pivot, half, segs[PROX].local); turnAbout(segs[HAND].pivot, half, segs[HAND].local);
        FINGERS.forEach((f, k) => {
          const q = F[f], c = v.c[k];
          const cl = (x, lo = 0) => Math.max(lo, Math.min(1, x));
          const cm = cl(c + (v.xm || 0), -0.35), cp = cl(c + (v.xp || 0)), cd = cl(Math.max(0, c * 1.1 - 0.1) + (v.xd || 0));
          const q1 = qAx(q.n1, D(v.sp) * SPREAD[f] * (1 - 0.7 * Math.max(0, cm))).multiply(qAx(q.a1, D(CURL.mcp * cm)));
          turnAbout(segs[S(`${f}1`)].pivot, q1, segs[S(`${f}1`)].local);
          turnAbout(segs[S(`${f}2`)].pivot, qAx(q.a2, D(CURL.pip * cp)), segs[S(`${f}2`)].local);
          turnAbout(segs[S(`${f}3`)].pivot, qAx(q.a3, D(CURL.dip * cd)), segs[S(`${f}3`)].local);
        });
        const qo = qAx(oppAxis, oppAngle * v.to - D(40) * (v.te || 0)).multiply(qAx(m1.ax, D(-50) * v.to));
        turnAbout(segs[S('thumb1')].pivot, qo, segs[S('thumb1')].local);
        turnAbout(segs[S('thumb2')].pivot, qAx(ta2, D(THUMB.mcp * v.tb)), segs[S('thumb2')].local);
        turnAbout(segs[S('thumb3')].pivot, qAx(ta3, D(THUMB.ip * v.tb)), segs[S('thumb3')].local);
      },
    };
  },
};

// ===================== HEAD =====================
// head frame (head-structures.js): +X the body's left, +Y up, +Z front. Whole-neck motion is shared between the top two
// joints (in the model) and the lower neck (C3 to C7, not in this model: drawn as a smooth bend of the neck below C2).
export const HEAD_RANGES = {
  nod: [-60, 50], // extension (look up) / flexion (chin down)
  turn: [-80, 80], // + toward the person's left
  tilt: [-45, 45], // + ear toward the right shoulder
  jaw: [0, 1], // mouth open (0 closed, 1 wide open, about 45-50 mm between the front teeth)
};
// share of each motion taken by the joint between the skull and C1 (C0-C1) and by C1-C2; the rest is the lower neck
const SHARE = { flex: [0.22, 0.12], ext: [0.25, 0.12], turn: [0.04, 0.5], tilt: [0.1, 0.06] };

const headRig = {
  build(meshes) {
    const segs = [];
    const seg = (name, parent, pivot) => { segs.push({ name, parent: parent === null ? -1 : segs.findIndex((s) => s.name === parent), pivot: pivot.clone(), local: new THREE.Matrix4() }); return segs.length - 1; };
    // pivots: the lower neck turns about a point around C5; C1-C2 about the dens; nodding at the occipital condyles;
    // the jaw about its condyles, which also glide forward onto the eminence as the mouth opens wide
    const lowNeck = V(0, -15.5, -1.8), dens = V(0, -5.6, -0.6), condyles = V(0, -4.7, -1.2);
    const tmjR = meshes.right_tmj_disc ? centroid(pts(meshes.right_tmj_disc)) : V(-4.3, -1.4, 1.35), tmjL = meshes.left_tmj_disc ? centroid(pts(meshes.left_tmj_disc)) : V(4.3, -1.4, 1.35);
    const jawPivot = tmjR.clone().lerp(tmjL, 0.5).add(V(0, -0.7, 0));
    seg('root', null, V(0, -20, 0));
    seg('neck', 'root', lowNeck);
    seg('c1', 'neck', dens);
    seg('skull', 'c1', condyles);
    seg('jaw', 'skull', jawPivot);
    seg('discs', 'skull', jawPivot);
    const S = (n) => segs.findIndex((s) => s.name === n);
    const ROOT = S('root'), NECK = S('neck'), SKULL = S('skull'), JAW = S('jaw');
    const SK = ['frontal_bone', 'right_parietal_bone', 'left_parietal_bone', 'right_temporal_bone', 'left_temporal_bone', 'occipital_bone', 'sphenoid_bone', 'ethmoid_bone', 'nasal_bones', 'maxilla', 'right_zygomatic_bone', 'left_zygomatic_bone', 'palatine_bones', 'vomer', 'lacrimal_bones', 'upper_teeth', 'brain', 'eyes', 'eye_nerves', 'eye_muscles', 'soft_palate_muscles'];
    const RIGID = Object.fromEntries(SK.map((id) => [id, 'skull']));
    Object.assign(RIGID, { mandible: 'jaw', lower_teeth: 'jaw', c1: 'c1', c2: 'neck', right_tmj_disc: 'discs', left_tmj_disc: 'discs' });
    // distance helpers: bones near the mouth and the skull base; the neck as a cylinder
    const near = (ids) => ids.filter((id) => meshes[id]).map((id) => { const g = meshes[id].geometry; if (!g.boundingBox) g.computeBoundingBox(); return { g, box: g.boundingBox.clone().expandByScalar(3) }; });
    const SKN = near(['maxilla', 'upper_teeth', 'occipital_bone', 'right_temporal_bone', 'left_temporal_bone', 'right_zygomatic_bone', 'left_zygomatic_bone']), JW = near(['mandible', 'lower_teeth']);
    const q = new THREE.Vector3();
    const distTo = (list, x, y, z) => { let d = 9; q.set(x, y, z); for (const o of list) if (o.box.containsPoint(q)) d = Math.min(d, o.g.boundsTree.closestPointToPoint(q).distance); return d; };
    // where on the neck: 0 = the cut at the bottom (still), 0.5 = C2 level (the lower-neck share), 1 = skull
    const chainAt = (u, top) => (u < 0.5 ? [ROOT, NECK, u * 2] : [NECK, top, u * 2 - 1]);
    return {
      segs, defaults: { nod: 0, turn: 0, tilt: 0, jaw: 0 },
      rigid(id) { if (id === 'hyoid') return ['neck', 'jaw', 0.35]; return RIGID[id]; },
      soft(id, x, y, z) {
        if (id === 'brain_arteries') return y > -4.6 ? [SKULL, SKULL, 1] : chainAt(0.5 * smooth(y, -12.5, -8), SKULL);
        if (y > 0.5 && id !== 'sternocleidomastoid') return [SKULL, SKULL, 1];
        const tau = 0.8;
        const dS = distTo(SKN, x, y, z), dJ = distTo(JW, x, y, z);
        const m = Math.min(dS, dJ), wS = Math.exp(-(dS - m) / tau), wJ = Math.exp(-(dJ - m) / tau);
        // head or neck: by a line from below the back of the skull to below the chin (the same for skin and the muscles
        // under it, so nothing pokes through); jaw or skull: by which is nearer
        const h = smooth(y + 0.31 * z, -10.5, -6.8), j = wJ / (wS + wJ);
        const u = h + (1 - h) * 0.5 * smooth(y, -12.8, -7.5);
        const a = chainAt(u, SKULL);
        if (u < 0.5 || j < 0.01) return a;
        if (j > 0.99) return chainAt(u, JAW);
        return [...a, ...chainAt(u, JAW), j];
      },
      locals(v) {
        for (const s of segs) s.local.identity();
        const flex = Math.max(0, v.nod), ext = Math.min(0, v.nod);
        const part = (k) => ({ low: 1 - SHARE[k][0] - SHARE[k][1], c12: SHARE[k][1], c01: SHARE[k][0] });
        const F = part('flex'), E = part('ext'), Tn = part('turn'), Tl = part('tilt');
        const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
        const rot = (w) => qAx(Y, D(v.turn) * w.t).multiply(qAx(X, D(flex) * w.f + D(ext) * w.e)).multiply(qAx(Z, D(v.tilt) * w.l));
        turnAbout(segs[NECK].pivot, rot({ t: Tn.low, f: F.low, e: E.low, l: Tl.low }), segs[NECK].local);
        turnAbout(segs[S('c1')].pivot, rot({ t: Tn.c12, f: F.c12, e: E.c12, l: Tl.c12 }), segs[S('c1')].local);
        turnAbout(segs[SKULL].pivot, rot({ t: Tn.c01, f: F.c01, e: E.c01, l: Tl.c01 }), segs[SKULL].local);
        // jaw: about 28 degrees of turning; the condyles glide forward and down (about 1.5 cm) in the second half
        const o = v.jaw, glide = V(0, -0.45, 1).normalize().multiplyScalar(1.5 * smooth(o, 0.25, 1));
        turnAbout(segs[JAW].pivot, qAx(X, D(28) * o), segs[JAW].local);
        segs[JAW].local.premultiply(new THREE.Matrix4().makeTranslation(glide.x, glide.y, glide.z));
        const dg = glide.clone().multiplyScalar(0.9);
        segs[S('discs')].local.makeTranslation(dg.x, dg.y, dg.z);
      },
    };
  },
};


// ===================== LEG (v0.62, exercise player) =====================
// leg frame (structures.js): +Y up, +Z front, +X toward the midline (inside of the right leg); knee joint near y = 0.
// Segments: pelvis (root; it can lie the body down), thigh, kneecap, shank, foot. The kneecap rides round the end of the
// thigh bone at about two thirds of the knee bend, and a quadriceps squeeze pulls it up (qs).
export const LEG_RANGES = {
  hf: [-20, 120], // hip: bend forward (flexion) / back (extension)
  ha: [-15, 40], // hip: leg out to the side (abduction) / across (adduction)
  hr: [-30, 45], // hip: knee turned out (external rotation) / in
  kf: [0, 140], // knee bend
  af: [-45, 25], // ankle: toes up (dorsiflexion) / pointed (plantarflexion)
  qs: [0, 1], // quadriceps squeeze: the kneecap slides up about 8 mm
  ox: [-90, 0], ly: [-90, 0], // body lying down: on the back (ox -90), then onto the other side (ly -90, the leg's outside up)
};
const legRig = {
  build(meshes) {
    const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
    const ctr = (id, fb) => (meshes[id] ? blob(meshes[id]).c : fb);
    const H = ctr('femoral_head_cartilage', V(-1, 44.3, 0));
    const fc = ctr('femoral_cartilage', V(0, 1.8, 0));
    const K = V(fc.x, 1.6, fc.z - 0.7); // flexion axis through the femoral condyles
    const tal = ctr('talus', V(0.2, -38.8, -0.3));
    const A = V(tal.x, -38.3, tal.z); // ankle axis, just under the top of the talus
    const pat = meshes.patella ? blob(meshes.patella) : { c: V(-1, 1, 3.2) };
    const segs = [];
    const seg = (name, parent, pivot) => { segs.push({ name, parent: parent === null ? -1 : segs.findIndex((q) => q.name === parent), pivot: pivot.clone(), local: new THREE.Matrix4() }); return segs.length - 1; };
    const PEL = seg('pelvis', null, H), TH = seg('thigh', 'pelvis', H), PAT = seg('kneecap', 'thigh', K), SH = seg('shank', 'thigh', K), FT = seg('foot', 'shank', A);
    const RIGID = { hip_bone: PEL, acetabular_cartilage: PEL, labrum: PEL, femur: TH, femoral_cartilage: TH, femoral_head_cartilage: TH, ligamentum_teres: TH,
      patella: PAT, patellar_cartilage: PAT, tibia: SH, fibula: SH, tibial_cartilage: SH, medial_meniscus: SH, lateral_meniscus: SH };
    for (const id of ['talus', 'calcaneus', 'navicular', 'cuboid', 'cuneiforms', 'metatarsal_1', 'metatarsal_2', 'metatarsal_3', 'metatarsal_4', 'metatarsal_5', 'toe_bones', 'foot_cartilage', 'ankle_cartilage']) RIGID[id] = FT;
    const patTop = pat.c.y + 2.2, patBot = pat.c.y - 1.9;
    const defaults = { hf: 0, ha: 0, hr: 0, kf: 0, af: 0, qs: 0, ox: 0, ly: 0 };
    const midHK = (H.y + K.y) / 2, midKA = (K.y + A.y) / 2;
    return {
      segs, defaults,
      rigid(id) { return RIGID[id]; },
      soft(id, x, y, z, info) {
        const kind = info.kind;
        if (id === 'quad_tendon') return [TH, PAT, smooth(patTop + 5 - y, 0, 5)];
        if (id === 'patellar_tendon') return [PAT, SH, smooth(patBot - y, 0, 3.5)];
        const w = kind === 'ligament' || kind === 'cartilage' ? 1.4 : 2.6;
        if (y > midHK) {
          // the hip: below it the thigh, above it the pelvis; the middle of the body (the groin and the private parts) stays
          // with the pelvis
          let f = smooth(H.y + 2 - y, -2, 9);
          if (kind === 'skin' || kind === 'fascia') f *= 1 - smooth(x - H.x, 4.5, 7.5);
          return [PEL, TH, f];
        }
        if (y > midKA) return [TH, SH, smooth(K.y - y, -w, w)];
        return [SH, FT, smooth(A.y - y, -1.4, 1.8)];
      },
      locals(v) {
        for (const q of segs) q.local.identity();
        if (v.ox || v.ly) turnAbout(H, qAx(Z, D(v.ly)).multiply(qAx(X, D(v.ox))), segs[PEL].local);
        const qh = qAx(X, -D(v.hf)).multiply(qAx(Z, -D(v.ha))).multiply(qAx(Y, -D(v.hr)));
        turnAbout(H, qh, segs[TH].local);
        turnAbout(K, qAx(X, D(v.kf)), segs[SH].local);
        turnAbout(K, qAx(X, D(v.kf * 0.66)), segs[PAT].local);
        if (v.qs) { const m = new THREE.Matrix4().makeTranslation(0, 0.8 * v.qs, 0); segs[PAT].local.premultiply(m); }
        turnAbout(A, qAx(X, -D(v.af)), segs[FT].local);
      },
    };
  },
};

export const RIGS = { hand: handRig, head: headRig, leg: legRig };
