// More operations (v0.51): stitched repairs with anchors, injections, spinal fusion and kyphoplasty, discectomy, tension-band
// wiring, pins (K-wires) and an external fixator, drawn as real parts on the anatomy, sized from the structure they sit on.
// Simplified illustrations for doctor review, like the implants in treatments.js (same units: centimetres).
// Trimmed menisci and released bands (carpal tunnel, trigger finger) are drawn by the tissue's own shader in injuries.js.
import * as THREE from 'three';
import { V, clamp, hits, farSide, surfaceFrom, cyl, disc, boneFrame, ConvexGeometry, STRUCTURES } from './treatments.js';
import { LIMB } from './limbs.js';

const tube = (pts, r, seg = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), Math.max(8, pts.length * 6), r, seg, closed);
const kindOf = (id) => STRUCTURES[id]?.injury || STRUCTURES[id]?.kind;
const perpOf = (d) => (Math.abs(d.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0)).cross(d).normalize();
const SUT = 0.035; // suture radius (drawn a little thicker than real so it shows)

export function buildMore(B, id, inj, p, n, ctx) {
  switch (inj.type) {
    case 101: return repair(B, id, inj, p, n, ctx);
    case 103: return injection(B, id, inj, p, n);
    case 104: return /^c/.test(id) ? acdf(B, id) : fusion(B, id);
    case 105: return cement(B, id);
    case 106: return tensionBand(B, id, p, n);
    case 107: return kwires(B, id, p, n);
    case 108: return exfix(B, id, p, n);
    default: return null; // 102 trim, 109 release, 110 discectomy (window): drawn by the shaders
  }
}

// ---------- parts of neighbouring structures that an operation changes ----------
const discBelow = (v) => Object.keys(STRUCTURES).find((k) => k.startsWith(`disc_${v}_`));
const nextBone = (v) => { const m = /^([ctl])(\d+)$/.exec(v); if (!m) return null; const n = +m[2], L = m[1];
  if (L === 'c') return n < 7 ? `c${n + 1}` : 't1'; if (L === 't') return n < 12 ? `t${n + 1}` : 'l1'; return n < 5 ? `l${n + 1}` : 'sacrum'; };
export function linkedParts(B, list) {
  const out = [];
  for (const x of list) {
    if (x.type === 104 && B.mesh(discBelow(x.id))) out.push({ id: discBelow(x.id), type: 104, virt: true, seed: 0, anchor: { u: 0, p: [0, 0, 0], n: [0, 1, 0] } });
    if (x.type === 110) { const v = x.id.split('_')[1], w = B.mesh(v) && laminaWindow(B, v, x.anchor?.p?.[0] ?? 0); if (w) out.push({ id: v, type: 110, virt: true, seed: 0, r: w.r, anchor: { p: w.c.toArray(), n: [0, 0, -1] } }); }
  }
  return out;
}

// ---------- vertebra shape: the body (front), its size, and the pedicles (the short pillars to the arch behind) ----------
// Spine page frame: +X the body's left, +Y up, +Z front. `top`: use only the top of the bone (the sacrum's first segment).
function vertebra(B, id) {
  const m = B.mesh(id); if (!m) return null; const g = m.geometry; if (g.userData.vert) return g.userData.vert;
  const P = g.attributes.position.array; let pts = [];
  for (let i = 0; i < P.length; i += 3) pts.push(V(P[i], P[i + 1], P[i + 2]));
  if (id === 'sacrum') { const ymax = Math.max(...pts.map((q) => q.y)); pts = pts.filter((q) => q.y > ymax - 3.2); }
  const zmax = Math.max(...pts.map((q) => q.z)), zmin = Math.min(...pts.map((q) => q.z)), depth = zmax - zmin;
  const isNeck = /^c/.test(id), body = pts.filter((q) => q.z > zmax - (isNeck ? 0.4 : 0.4) * depth && Math.abs(q.x) < (isNeck ? 1.6 : 3.2));
  const c = body.reduce((a, q) => a.add(q), V()).divideScalar(body.length || 1);
  const xs = body.map((q) => q.x), ys = body.map((q) => q.y), zs = body.map((q) => q.z);
  const halfW = (Math.max(...xs) - Math.min(...xs)) / 2, h = Math.max(...ys) - Math.min(...ys), bodyBack = Math.min(...zs), bodyD = Math.max(...zs) - bodyBack;
  // pedicles: bone just behind the body's back wall, at mid height, either side of the canal
  const ped = [-1, 1].map((sg) => { const q = pts.filter((v) => v.z < bodyBack + 0.15 && v.z > bodyBack - (isNeck ? 0.9 : 1.6) && v.x * sg > 0.35 && Math.abs(v.y - c.y) < h * 0.35);
    return q.length ? q.reduce((a, v) => a.add(v), V()).divideScalar(q.length) : V(c.x + sg * halfW * 0.75, c.y, bodyBack - 0.8); });
  return (g.userData.vert = { m, c, halfW, h, bodyBack, bodyD, front: zmax, back: zmin, ped, top: Math.max(...ys), bottom: Math.min(...ys) });
}

// the window of a discectomy: on the lower edge of the arch (lamina) of the vertebra above the disc, on the side of the bulge
function laminaWindow(B, v, x0) {
  const info = vertebra(B, v); if (!info) return null;
  const P = info.m.geometry.attributes.position.array, sg = x0 > 0.2 ? 1 : x0 < -0.2 ? -1 : -1; let best = null;
  for (let i = 0; i < P.length; i += 3) { const q = V(P[i], P[i + 1], P[i + 2]); if (q.z > info.bodyBack - 1.3 || q.x * sg < 0.4 || q.x * sg > 1.6) continue; if (!best || q.y < best.y) best = q; }
  if (!best) return null;
  return { c: V(sg * 0.85, best.y + 0.55, best.z + 0.15), r: 0.85 };
}

// ---------- stitched repair ----------
function ringVerts(g, u) {
  const UV = g.attributes.uv.array, P = g.attributes.position.array, R = g.attributes.aRad?.array, out = [];
  for (let i = 0; i < UV.length / 2; i++) if (UV[i * 2] === u) out.push({ p: V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), a: R ? R[i] : 0 });
  return out;
}
function boneIds(B) { return Object.keys(B.m.meshes).filter((k) => STRUCTURES[k]?.kind === 'bone' && B.m.meshes[k].visible !== false); }
function nearestBone(B, q, ids = boneIds(B)) {
  let best = null;
  for (const k of ids) { const m = B.mesh(k); if (!m) continue; const r = m.geometry.boundsTree.closestPointToPoint(q); if (r && (!best || r.distance < best.d)) best = { id: k, m, p: r.point.clone(), d: r.distance }; }
  return best;
}
// a small screw-in suture anchor, head flush with the bone, two suture limbs coming out of it
function anchor(B, head, dir, len = 1.3, r = 0.2) {
  dir = dir.clone().normalize();
  B.screw(head.clone().addScaledVector(dir, 0.05), dir, len, r, { kind: 'none', mat: B.mats.anchor });
  B.put(disc(head.clone().addScaledVector(dir, 0.05), dir, r * 0.95, 0.12, 14), B.mats.anchor);
}
const knot = (B, q, r = 0.075) => B.put(new THREE.SphereGeometry(r, 10, 8).translate(q.x, q.y, q.z), B.mats.suture);

function repair(B, id, inj, p, n, ctx) {
  const mesh = B.mesh(id), g = mesh.geometry, R = g.userData.rings; if (!R) return null;
  const kind = kindOf(id), tear = ctx.tear, u = tear?.anchor?.u ?? inj.anchor.u;
  if (kind === 'meniscus') return meniscusRepair(B, mesh, u, tear ? tear.type : 0);
  if (kind === 'labrum') return labrumRepair(B, mesh, u);
  const u0 = R[0].u, u1 = R[R.length - 1].u, f = (u - u0) / (u1 - u0 || 1);
  // which end is fixed to bone: the end nearer a bone; the rotator cuff is always repaired onto the arm bone (its footprint)
  // tendons and ligaments that are repaired onto a known bone (where they tear off it)
  const onto = { rotator_cuff_tendon: 'humerus', thumb_ucl: 'thumb_proximal', distal_biceps_tendon: 'radius', elbow_ucl: 'ulna' }[id];
  if (onto && B.mesh(onto)) { const d = (r) => B.mesh(onto).geometry.boundsTree.closestPointToPoint(r.center).distance, end = d(R[0]) < d(R[R.length - 1]) ? 0 : 1;
    return id === 'rotator_cuff_tendon' ? cuffRepair(B, mesh, end, [onto]) : endRepair(B, mesh, end, [onto]); }
  if (f < 0.2 || f > 0.8) return endRepair(B, mesh, f < 0.5 ? 0 : 1);
  return sideStitch(B, mesh, u);
}
// the cross-section of a tendon at a ring: centre, width axis (w, half width W), thickness axis (t, half thickness)
function section(g, ring) {
  const vs = ringVerts(g, ring.u), c = ring.center, tg = ring.tangent;
  let a = perpOf(tg), b = tg.clone().cross(a); let C = [0, 0, 0];
  for (const { p } of vs) { const d = p.clone().sub(c); const x = d.dot(a), y = d.dot(b); C[0] += x * x; C[1] += x * y; C[2] += y * y; }
  const ang = 0.5 * Math.atan2(2 * C[1], C[0] - C[2]); const w = a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b, Math.sin(ang)).normalize(), t = tg.clone().cross(w).normalize();
  let W = 0, Tk = 0; for (const { p } of vs) { const d = p.clone().sub(c); W = Math.max(W, Math.abs(d.dot(w))); Tk = Math.max(Tk, Math.abs(d.dot(t))); }
  return { vs, c, w, t, W, T: Tk, tg };
}
// the surface point of a ring on the side `dir` (from its centre), lifted a little off the surface
function surf(g, ring, dir, lift = 0.03) {
  const vs = ringVerts(g, ring.u), c = ring.center; let best = null, bd = -2;
  for (const { p } of vs) { const d = p.clone().sub(c); const l = d.length() || 1; const s = d.dot(dir) / l; if (s > bd) { bd = s; best = p; } }
  return best ? best.clone().addScaledVector(best.clone().sub(c).normalize(), lift) : c.clone();
}
const ringNear = (R, u) => R.reduce((a, r) => (Math.abs(r.u - u) < Math.abs(a.u - u) ? r : a), R[0]);

// mid-tendon tear: the ends sewn together with two locking (Krackow-style) stitches along each edge and a knot over the repair
function sideStitch(B, mesh, u) {
  const g = mesh.geometry, R = g.userData.rings, S = section(g, ringNear(R, u)), span = clamp(S.W * 3.4, 1.2, 2.8);
  const ringLoop = (ring, lift, tilt = 0) => { const Sk = section(g, ring), pts = []; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2;
      const p = surf(g, ring, Sk.w.clone().multiplyScalar(Math.cos(a)).addScaledVector(Sk.t, Math.sin(a)), lift); pts.push(p.addScaledVector(ring.tangent, tilt * Math.sin(a))); } return pts; };
  // locking loops round the tendon on each side of the tear (as in a Krackow stitch), joined by a strand along each edge
  const us = [-1, -0.68, -0.36, 0.36, 0.68, 1].map((f) => u + f * span);
  for (const uu of us) B.put(tube(ringLoop(ringNear(R, uu), 0.03, 0.12), SUT, 6, true), B.mats.suture);
  for (const sg of [-1, 1]) { const pts = us.concat([u]).sort((a, b) => a - b).map((uu) => { const r = ringNear(R, uu); return surf(g, r, section(g, r).w.clone().multiplyScalar(sg), 0.04); });
    B.put(tube(pts, SUT), B.mats.suture); }
  // a fine running stitch round the seam, tied on top
  B.put(tube(ringLoop(ringNear(R, u), 0.02), SUT * 0.75, 5, true), B.mats.suture);
  knot(B, surf(g, ringNear(R, u), S.t, 0.07), 0.09);
  return null;
}
// a tendon or ligament torn off the bone: anchors in the bone at its footprint, stitches over the end (single row)
function endRepair(B, mesh, end, ids) {
  const g = mesh.geometry, R = g.userData.rings, last = end ? R.length - 1 : 0, rEnd = R[last], inward = end ? -1 : 1;
  const S = section(g, rEnd), nb = nearestBone(B, rEnd.center, ids); if (!nb) return sideStitch(B, mesh, rEnd.u);
  const down = nb.p.clone().sub(rEnd.center).normalize(), count = S.W > 0.7 ? 2 : 1;
  for (let j = 0; j < count; j++) {
    const off = count === 1 ? 0 : (j - 0.5) * S.W * 0.9, q = rEnd.center.clone().addScaledVector(S.w, off);
    const bp = nb.m.geometry.boundsTree.closestPointToPoint(q).point; anchor(B, bp, down, 1.1, clamp(S.W * 0.28, 0.13, 0.22));
    // a mattress stitch: up through the tendon a little way from the end, across and back down into the anchor
    const rIn = ringNear(R, rEnd.u + inward * clamp(S.W * 1.6, 0.5, 1.2)), Si = section(g, rIn);
    const up = Si.t.dot(down) > 0 ? Si.t.clone().negate() : Si.t.clone();
    const a1 = surf(g, rIn, up.clone().addScaledVector(Si.w, (off - 0.18) / (Si.W || 1)).normalize()), a2 = surf(g, rIn, up.clone().addScaledVector(Si.w, (off + 0.18) / (Si.W || 1)).normalize());
    B.put(tube([bp, a1.clone().addScaledVector(up, -0.05), a1, a2, a2.clone().addScaledVector(up, -0.05), bp], SUT), B.mats.suture); knot(B, a1.clone().lerp(a2, 0.5).addScaledVector(up, 0.03));
  }
  return null;
}
// rotator cuff: a double-row "suture bridge": two anchors under the tendon (medial row) tied over it, their threads crossing
// over the top of the tendon to two anchors just beyond its edge on the bone (lateral row), pressing it flat onto its footprint
function cuffRepair(B, mesh, end, ids) {
  const g = mesh.geometry, R = g.userData.rings, last = end ? R.length - 1 : 0, rEnd = R[last], inward = end ? -1 : 1;
  const nb = nearestBone(B, rEnd.center, ids); if (!nb) return endRepair(B, mesh, end);
  const rMed = ringNear(R, rEnd.u + inward * 1.4), Sm = section(g, rMed), Se = section(g, rEnd);
  const down = nb.m.geometry.boundsTree.closestPointToPoint(rMed.center).point.sub(rMed.center).normalize(), up = down.clone().negate();
  const W = Math.min(Sm.W, 1.8), med = [], lat = [];
  for (const sg of [-1, 1]) {
    const bp = nb.m.geometry.boundsTree.closestPointToPoint(rMed.center.clone().addScaledVector(Sm.w, sg * W * 0.55)).point;
    anchor(B, bp, down, 1.5, 0.24); med.push({ bp, top: surf(g, rMed, up.clone().addScaledVector(Sm.w, (sg * W * 0.55) / (Sm.W || 1)).normalize(), 0.04) });
    const beyond = rEnd.center.clone().addScaledVector(rEnd.tangent, -inward * 0.9).addScaledVector(Se.w, sg * Math.min(Se.W, 1.8) * 0.6);
    const lp = nb.m.geometry.boundsTree.closestPointToPoint(beyond).point; const ln = lp.clone().sub(nb.m.geometry.boundsTree.closestPointToPoint(beyond.clone().addScaledVector(up, 2)).point).lengthSq() < 1e-6 ? down : lp.clone().sub(beyond.clone().addScaledVector(up, 1.5)).normalize();
    anchor(B, lp, ln, 1.6, 0.24); lat.push(lp);
  }
  // medial mattress knots, then each medial anchor's limbs to both lateral anchors over the top of the tendon
  for (const m of med) { B.put(tube([m.bp, m.top], SUT), B.mats.suture); knot(B, m.top, 0.1); }
  const overTop = (a, b) => { const pts = []; for (let k = 0; k <= 8; k++) { const f = k / 8, q = a.clone().lerp(b, f); const rr = ringNear(R, rMed.u + (rEnd.u - rMed.u) * f); const Sq = section(g, rr);
      const off = q.clone().sub(rr.center).dot(Sq.w); pts.push(f < 1 ? surf(g, rr, up.clone().addScaledVector(Sq.w, clamp(off / (Sq.W || 1), -1, 1) * 0.9).normalize(), 0.04) : b); }
    return pts; };
  for (const m of med) for (const l of lat) { const pts = overTop(m.top, l); pts[pts.length - 1] = l; B.put(tube(pts, SUT), B.mats.suture); }
  return null;
}
// meniscus: vertical stitches across the tear, each held by two tiny anchors that sit just outside the meniscus's outer edge
// (an all-inside repair); a radial tear gets stitches across it, side to side
function meniscusRepair(B, mesh, u, tearType) {
  const g = mesh.geometry, R = g.userData.rings;
  const at = (uu, a, top) => { const r = ringNear(R, uu), vs = ringVerts(g, r.u).filter((v) => Math.abs(v.a - a) < 0.14); if (!vs.length) return r.center.clone();
    const b = vs.reduce((x, v) => (top ? v.p.y > x.p.y : v.p.y < x.p.y) ? v : x); return b.p.clone().add(V(0, top ? 0.03 : -0.03, 0)); };
  const outer = (uu, dy) => { const r = ringNear(R, uu), vs = ringVerts(g, r.u); const o = vs.reduce((x, v) => (v.a < x.a ? v : x)); return o.p.clone().addScaledVector(r.side, 0.28).add(V(0, dy, 0)); };
  const stitch = (uu, aIn) => {
    const tIn = at(uu, aIn, true), tOut = at(uu, 0.12, true), bIn = at(uu, aIn, false), bOut = at(uu, 0.12, false), oT = outer(uu, 0.12), oB = outer(uu, -0.12);
    B.put(tube([oT, tOut, tIn], SUT), B.mats.suture); B.put(tube([oB, bOut, bIn], SUT), B.mats.suture); B.put(tube([tIn, tIn.clone().lerp(bIn, 0.5).addScaledVector(ringNear(R, uu).side, -0.08), bIn], SUT), B.mats.suture);
    knot(B, tIn, 0.06);
    for (const [q, dy] of [[oT, 0.12], [oB, -0.12]]) { const r = ringNear(R, uu), a = q.clone().addScaledVector(r.tangent, -0.25), b = q.clone().addScaledVector(r.tangent, 0.25); B.put(cyl(a, b, 0.07, 0.07, 10), B.mats.anchor); void dy; }
  };
  if (tearType === 11) { // radial split: two stitches across the split, side to side
    for (const a of [0.3, 0.58]) { const p0 = at(u - 0.35, a, true), p1 = at(u + 0.35, a, true), q0 = at(u - 0.35, a, false), q1 = at(u + 0.35, a, false);
      B.put(tube([p0, p0.clone().lerp(p1, 0.5).add(V(0, 0.03, 0)), p1, p1.clone().lerp(q1, 0.5), q1, q0, q0.clone().lerp(p0, 0.5), p0], SUT, 6, true), B.mats.suture); knot(B, p0.clone().lerp(p1, 0.5).add(V(0, 0.04, 0)), 0.06); }
    return null;
  }
  const list = tearType === 13 ? [0.25, 0.8] : tearType === 12 ? [-1.15, -0.4, 0.4, 1.15] : [-0.45, 0.45];
  const aIn = tearType === 13 ? 0.58 : 0.68;
  for (const du of list) stitch(u + du, aIn);
  return null;
}
// labrum: anchors in the rim of the socket, each thread looping round the labrum and tied on its outer side
function labrumRepair(B, mesh, u) {
  const g = mesh.geometry, R = g.userData.rings, ids = [LIMB === 'shoulder' ? 'scapula' : 'hip_bone'].filter((k) => B.mesh(k));
  for (const du of [-0.9, 0, 0.9]) {
    const r = ringNear(R, u + du), nb = nearestBone(B, r.center, ids.length ? ids : undefined); if (!nb) continue;
    const into = nb.p.clone().sub(r.center).normalize(), ax = r.tangent.clone(), a = into.clone().addScaledVector(ax, -into.dot(ax)).normalize(), b = ax.clone().cross(a);
    // the anchor goes in at the edge of the joint surface, angled away from the joint
    anchor(B, nb.p, into, 1.4, 0.15);
    const rad = r.radius * 1.12, pts = [nb.p.clone()];
    for (let k = 1; k < 12; k++) { const t = (k / 12) * Math.PI * 2; pts.push(r.center.clone().addScaledVector(a, Math.cos(t) * rad).addScaledVector(b, Math.sin(t) * rad)); }
    pts.push(nb.p.clone()); B.put(tube(pts, SUT), B.mats.suture);
    knot(B, r.center.clone().addScaledVector(a, -rad), 0.07);
  }
  return null;
}

// ---------- injection: a needle and syringe to the spot, the medicine spreading round the tip ----------
function skinDist(B, from, dir, max = 25) {
  const skin = B.mesh('skin'); if (!skin) return null;
  const hs = hits(skin, from, dir).filter((h) => h.distance > 0.1 && h.distance < max); return hs.length ? hs[0].distance : null; // the nearest skin surface
}
function injection(B, id, inj, p, n) {
  const kind = kindOf(id); let dir = n.clone().normalize();
  if (LIMB === 'spine' && (kind === 'spinaldisc' || kind === 'nerve')) dir = dir.clone().addScaledVector(V(0, 0, -1), 1.2).normalize(); // from the back
  const tip = p.clone().addScaledVector(dir, kind === 'bone' ? 0.15 : 0.08);
  const sd = skinDist(B, tip, dir), L = clamp((sd ?? 4) + 1.2, 2.5, 13);
  const hubAt = tip.clone().addScaledVector(dir, L);
  B.put(cyl(tip.clone().addScaledVector(dir, 0.12), hubAt, 0.042, 0.042, 8), B.mats.steel);
  B.put(cyl(tip, tip.clone().addScaledVector(dir, 0.12), 0.004, 0.042, 8), B.mats.steel); // bevelled tip
  B.put(cyl(hubAt, hubAt.clone().addScaledVector(dir, 0.75), 0.13, 0.22, 14), B.mats.hub);
  // 5 ml syringe: nozzle, clear barrel with some medicine left, rubber stopper, plunger and finger flange
  const s0 = hubAt.clone().addScaledVector(dir, 0.75), bL = 5.2, br = 0.62;
  B.put(cyl(s0, s0.clone().addScaledVector(dir, 0.45), 0.12, 0.12, 12), B.mats.glass);
  const b0 = s0.clone().addScaledVector(dir, 0.45), b1 = b0.clone().addScaledVector(dir, bL);
  B.put(cyl(b0, b1, br, br, 28), B.mats.glass); B.put(disc(b0, dir, br, 0.05, 28), B.mats.glass);
  const stop = b0.clone().addScaledVector(dir, bL * 0.42);
  B.put(cyl(b0.clone().addScaledVector(dir, 0.06), stop, br * 0.93, br * 0.93, 24), B.mats.fluid);
  B.put(cyl(stop, stop.clone().addScaledVector(dir, 0.35), br * 0.95, br * 0.95, 24), B.mats.rubber);
  const end = b1.clone().addScaledVector(dir, 1.6); B.put(cyl(stop.clone().addScaledVector(dir, 0.35), end, 0.16, 0.16, 10), B.mats.white);
  B.put(disc(end, dir, br * 0.95, 0.12, 24), B.mats.white);
  const fl = new THREE.BoxGeometry(br * 4.2, 0.12, br * 1.5); fl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)); fl.translate(b1.x, b1.y, b1.z); B.put(fl, B.mats.glass);
  // the medicine: a soft cloud round the tip
  const rnd = mulberry(inj.seed || 0.5), sz = kind === 'bone' || kind === 'jointcapsule' ? 0.75 : 0.5;
  for (let k = 0; k < 5; k++) { const o = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(sz * 0.9).addScaledVector(dir, -sz * 0.2), c = tip.clone().add(k ? o : V());
    B.put(new THREE.SphereGeometry(sz * (k ? 0.55 + rnd() * 0.3 : 0.75), 18, 12).translate(c.x, c.y, c.z), B.mats.drug).renderOrder = 3; }
  return null;
}
function mulberry(seed) { let a = Math.floor(seed * 1e9) || 7; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- spinal fusion (lumbar and thoracic): pedicle screws, two rods, an interbody cage with bone graft ----------
function pedicleScrews(B, info, neck = false) {
  const out = [];
  for (const [k, sg] of [[0, -1], [1, 1]]) {
    const pp = info.ped[k], aim = V(sg * info.halfW * 0.22, pp.y + (info.m.name === 'sacrum' ? -0.8 : 0), info.c.z + info.bodyD * 0.2);
    const d = aim.sub(pp).normalize(); // through the pedicle toward the front of the body, converging on the middle
    const back = farSide(info.m, pp, d.clone().negate(), 6) ?? 2.2; const entry = pp.clone().addScaledVector(d, -back);
    const len = clamp(back + info.bodyD * 0.75, 3, neck ? 1.6 : 5.0), r = clamp(info.halfW * 0.14, 0.2, 0.32);
    B.screw(entry, d, len, r, { kind: 'none', thread: 0.85 });
    // polyaxial tulip head with its set screw, sitting on the bone
    const t0 = entry.clone().addScaledVector(d, -0.15), t1 = entry.clone().addScaledVector(d, -1.25);
    B.put(cyl(t0, t1, r * 1.8, r * 1.9, 18), B.mats.ti); B.put(disc(t1.clone().addScaledVector(d, -0.05), d, r * 1.25, 0.12, 16), B.mats.hinge);
    out.push({ head: entry.clone().addScaledVector(d, -0.85), d, sg });
  }
  return out;
}
function cage(B, upper, lower, discId) {
  const dm = B.mesh(discId); let c, hw, hd, h;
  if (dm) { const g = dm.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox; c = bb.getCenter(V()); hw = (bb.max.x - bb.min.x) / 2; hd = (bb.max.z - bb.min.z) / 2; h = Math.max(0.6, upper.bottom - lower.top + 0.6); }
  if (!dm) { c = upper.c.clone().lerp(lower.c, 0.5); hw = upper.halfW; hd = upper.bodyD / 2; h = 1; }
  h = clamp(dm ? (dm.geometry.boundingBox.max.y - dm.geometry.boundingBox.min.y) * 0.45 : 1, 0.7, 1.3);
  const cy = (upper.c.y - upper.h * 0.42 + lower.c.y + lower.h * 0.42) / 2; c.y = cy; c.z = c.z + hd * 0.08;
  // an oblique (TLIF) cage across the front half of the disc space, with bone graft packed round it
  const L = hw * 1.25, W = Math.min(1.1, hd * 0.6), q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), THREE.MathUtils.degToRad(28));
  const box = new THREE.BoxGeometry(L, h * 0.92, W, 6, 2, 2); box.applyQuaternion(q); box.translate(c.x, c.y, c.z); B.put(box, B.mats.cage);
  for (const s of [-1, 1]) { const m = V(s * L * 0.42, 0, 0).applyQuaternion(q).add(c); B.put(cyl(m.clone().add(V(0, -h * 0.4, 0)), m.clone().add(V(0, h * 0.4, 0)), 0.04, 0.04, 6), B.mats.ti); } // marker pins
  const rnd = mulberry(0.37), pts = [];
  for (let k = 0; k < 40; k++) pts.push(c.clone().add(V((rnd() - 0.5) * hw * 1.3, (rnd() - 0.5) * h * 0.8, (rnd() - 0.1) * hd * 0.9)));
  const gr = new ConvexGeometry(pts); B.put(gr, B.mats.graftChips);
}
function fusion(B, id) {
  const lowId = nextBone(id), up = vertebra(B, id), lo = lowId && vertebra(B, lowId); if (!up || !lo) return null;
  const a = pedicleScrews(B, up), b = pedicleScrews(B, lo);
  for (const sg of [-1, 1]) { const h0 = a.find((x) => x.sg === sg), h1 = b.find((x) => x.sg === sg); if (!h0 || !h1) continue;
    const dy = h0.head.clone().sub(h1.head), e0 = h0.head.clone().addScaledVector(dy, 0.22), e1 = h1.head.clone().addScaledVector(dy, -0.22), mid = h0.head.clone().lerp(h1.head, 0.5).add(V(0, 0, -0.18));
    void mid; B.put(tube([e0, h0.head, h1.head, e1], 0.28, 16), B.mats.ti);
    for (const e of [e0, e1]) B.put(new THREE.SphereGeometry(0.28, 12, 8).translate(e.x, e.y, e.z), B.mats.ti); }
  cage(B, up, lo, discBelow(id));
  return null;
}
// neck: anterior cervical discectomy and fusion, a cage in the disc space and a low plate on the front of both bodies
function acdf(B, id) {
  const lowId = nextBone(id), up = vertebra(B, id), lo = lowId && vertebra(B, lowId); if (!up || !lo) return null;
  cage(B, up, lo, discBelow(id));
  // a low-profile plate on the front of both bodies: straight from top to bottom, curved a little round the bodies
  const yT = up.c.y + up.h * 0.12, yB = lo.c.y - lo.h * 0.12, rows = 12, cols = 8, wid = clamp(Math.min(up.halfW, lo.halfW) * 1.05, 0.7, 0.95);
  const frontAt = (x, y) => { let best = null; for (const m of [up.m, lo.m]) { const s = surfaceFrom(m, V(x, y, (up.c.z + lo.c.z) / 2), V(0, 0, 1), 8); if (s && (!best || s.z > best.z)) best = s; } return best ? best.z : null; };
  const zs = []; for (let i = 0; i <= 6; i++) { const z = frontAt(0, yT + ((yB - yT) * i) / 6); if (z != null) zs.push(z); }
  const zT = frontAt(0, yT) ?? Math.max(...zs), zB = frontAt(0, yB) ?? Math.max(...zs), zMid = Math.max(...zs);
  const outer = [], inner = [], tri = [], at = (i, k, th) => { const f = i / rows, y = yT + (yB - yT) * f, x = (k / cols - 0.5) * 2 * wid;
    const zLine = Math.max(zT + (zB - zT) * f, zMid - 0.25) + 0.06; return V(x, y, zLine - 0.35 * (x / wid) ** 2 + th); };
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) { inner.push(...at(i, k, 0).toArray()); outer.push(...at(i, k, 0.22).toArray()); }
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const a0 = i * (cols + 1) + k; tri.push(a0, a0 + cols + 1, a0 + 1, a0 + 1, a0 + cols + 1, a0 + cols + 2); }
  B.put(slabGeo(outer, inner, tri), B.mats.tiDouble);
  // two screws into each body, angled toward the middle and away from the disc
  for (const [i, tilt] of [[1.2, 0.3], [rows - 1.2, -0.3]]) for (const sg of [-1, 1]) { const q = at(i, cols / 2 + sg * cols * 0.3, 0.22); const d = V(-sg * 0.2, tilt, -1).normalize(); B.screw(q, d, 1.5, 0.2, { kind: 'plate' }); }
  // a window in the middle of the plate to see the cage
  return null;
}
function slabGeo(outer, inner, tri) { // closed slab from matching outer and inner surfaces (as in treatments.js)
  const n = outer.length / 3, pos = [...outer, ...inner], idx = [];
  for (let t = 0; t < tri.length; t += 3) { idx.push(tri[t], tri[t + 1], tri[t + 2]); idx.push(tri[t] + n, tri[t + 2] + n, tri[t + 1] + n); }
  const ec = new Map(); const key = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k], b = tri[t + ((k + 1) % 3)]; const K = key(a, b); const e = ec.get(K); if (e) e.c++; else ec.set(K, { a, b, c: 1 }); }
  for (const e of ec.values()) if (e.c === 1) idx.push(e.a, e.b, e.b + n, e.a, e.b + n, e.a + n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------- kyphoplasty: cement filling the front of the collapsed body, with a thin tail along each needle track ----------
function cement(B, id) {
  const v = vertebra(B, id); if (!v) return null;
  const geo = new THREE.IcosahedronGeometry(1, 4), P = geo.attributes.position, rnd = mulberry(0.61);
  const bumps = Array.from({ length: 14 }, () => [V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.1 + rnd() * 0.22]);
  for (let i = 0; i < P.count; i++) { const q = V(P.getX(i), P.getY(i), P.getZ(i)); let s = 1; for (const [d, a] of bumps) s += a * Math.max(0, q.dot(d)) ** 6; q.multiplyScalar(s); P.setXYZ(i, q.x, q.y, q.z); }
  geo.scale(v.halfW * 0.48, Math.min(v.h * 0.24, v.bodyD * 0.3), v.bodyD * 0.3); geo.translate(v.c.x, v.c.y, v.c.z); geo.computeVertexNormals();
  B.put(geo, B.mats.cement);
  for (const k of [0, 1]) { const pp = v.ped[k], a = pp.clone().add(V(0, 0, -0.4)), b = v.c.clone().lerp(pp, 0.45); B.put(cyl(a, b, 0.1, 0.16, 10), B.mats.cement); }
  return null;
}

// ---------- tension-band wiring (kneecap, olecranon): two pins and a figure-of-eight wire ----------
function tensionBand(B, id, p, n) {
  const mesh = B.mesh(id);
  let F = boneFrame(mesh);
  if (id === 'patella') { // the kneecap is about as wide as it is tall: use the up axis, not its longest one
    const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(V());
    F = { ax: V(0, 1, 0), e1: V(1, 0, 0), lo: bb.min.y, hi: bb.max.y, len: bb.max.y - bb.min.y, lineAt: (t) => V(c.x, t, c.z), tOf: (q) => q.y, radiusAt: () => (bb.max.x - bb.min.x) / 2 };
  }
  const ax = F.ax.clone();
  let sd = (id === 'ulna' ? V(0, 0, -1) : n.clone()); // the wire lies on the side the muscle pulls: the back of the elbow, the front of the kneecap
  sd.addScaledVector(ax, -sd.dot(ax)); if (sd.lengthSq() < 0.01) sd = F.e1.clone(); sd.normalize(); const w = ax.clone().cross(sd).normalize();
  const extent = (o, d, max) => farSide(mesh, o, d, max) ?? 1;
  const pts0 = [], wires = [];
  let tTop, tBot, sp, depth;
  if (id === 'patella') { tTop = F.hi + 0.22; tBot = F.lo - 0.22; const c = F.lineAt((F.lo + F.hi) / 2); sp = clamp(extent(c, w, 6) * 0.55, 0.6, 1.3); depth = clamp(extent(c, sd, 4) * 0.35, 0.3, 0.8); }
  else { tTop = F.hi + 0.15; tBot = F.hi - clamp(F.len * 0.22, 4, 6.5); sp = clamp(F.radiusAt(F.hi - 2) * 0.45, 0.25, 0.55); depth = 0; }
  const inBone = (t, off) => { const tc = clamp(t, F.lo + 0.6, F.hi - 0.6), c = F.lineAt(tc); const front = id === 'patella' ? surfaceFrom(mesh, c, sd, 8) : null; const back = id === 'ulna' ? surfaceFrom(mesh, c, sd, 8) : null;
    return (front ? front.clone().addScaledVector(sd, -depth) : back ? back.clone().addScaledVector(sd, -0.75) : c).addScaledVector(w, off).addScaledVector(ax, t - tc); };
  for (const sg of [-1, 1]) { const a = inBone(tTop, sg * sp), b = inBone(tBot, sg * sp); B.put(cyl(a, b, 0.1, 0.1, 10), B.mats.steel); wires.push({ a, b });
    // the top end bent over into a hook (as the wire is bent and tapped down)
    const hook = [a, a.clone().addScaledVector(ax, 0.2), a.clone().addScaledVector(ax, 0.2).addScaledVector(sd, 0.3)]; B.put(tube(hook, 0.1, 8), B.mats.steel); }
  // figure of eight: on the tension side (front of the kneecap, back of the elbow)
  const onSurf = (q, lift = 0.1) => { const s = surfaceFrom(mesh, q, sd, 6); const d = s ? s.clone().sub(q).dot(sd) + lift : 0.3; return q.clone().addScaledVector(sd, clamp(d, 0.15, id === 'patella' ? depth + 0.25 : 1.0)); }; // hug the bone, never bow away
  let bA, bB;
  if (id === 'patella') { bA = wires[0].b; bB = wires[1].b; }
  else { const th = Math.max(F.lo + 1, F.tOf(p) - 2.8), c = F.lineAt(th), half = extent(c, w, 5) + 0.15, half2 = extent(c, w.clone().negate(), 5) + 0.15;
    bA = c.clone().addScaledVector(w, -half2); bB = c.clone().addScaledVector(w, half); B.put(cyl(bA, bB, 0.065, 0.065, 8), B.mats.steel); }
  const tA = wires[0].a.clone().addScaledVector(ax, -0.05), tB = wires[1].a.clone().addScaledVector(ax, -0.05);
  const cross = (from, to) => { const out = []; for (let k = 0; k <= 10; k++) out.push(onSurf(from.clone().lerp(to, k / 10))); return out; };
  const around = (x, y, dirAx) => { const m = x.clone().lerp(y, 0.5).addScaledVector(ax, dirAx * 0.18).addScaledVector(sd, -0.15); return [x, m, y]; };
  const path = [...cross(tA, bB), ...around(bB, bA, -1).slice(1, -1), ...cross(bA, tB), ...around(tB, tA, 1).slice(1)];
  B.put(tube(path, 0.065, 8, true), B.mats.steel);
  void pts0; return { reduce: true };
}

// ---------- pins (K-wires): two or three smooth wires across the break, bent outside the skin ----------
function kwires(B, id, p, n) {
  const mesh = B.mesh(id), F = boneFrame(mesh), ax = F.ax, tf = F.tOf(p), mid = (F.lo + F.hi) / 2, endSide = tf > mid ? 1 : -1, R = F.radiusAt(tf);
  let sd = n.clone().addScaledVector(ax, -n.dot(ax)); if (sd.lengthSq() < 0.01) sd = F.e1.clone(); sd.normalize(); const w = ax.clone().cross(sd).normalize();
  const room = endSide > 0 ? F.hi - tf : tf - F.lo, tE = tf + endSide * clamp(Math.min(room * 0.7, R * 2.6), 0.4, 3.5), r = clamp(R * 0.12, 0.05, 0.1);
  const angs = R > 0.6 ? [0, 75, -75] : [0, 90];
  for (const a of angs) {
    const rk = sd.clone().multiplyScalar(Math.cos(THREE.MathUtils.degToRad(a))).addScaledVector(w, Math.sin(THREE.MathUtils.degToRad(a)));
    const E = surfaceFrom(mesh, F.lineAt(tE), rk, 8); if (!E) continue;
    const d = rk.clone().multiplyScalar(-1).addScaledVector(ax, -endSide * 1.1).normalize(); // about 45 degrees across the break
    const far = farSide(mesh, E.clone().addScaledVector(d, 0.05), d, F.len) ?? R * 3; const tip = E.clone().addScaledVector(d, far + 0.25);
    const sk = Math.min(skinDist(B, E, d.clone().negate(), 8) ?? 1.0, 2.2); const out = E.clone().addScaledVector(d, -(sk + 0.6));
    B.put(cyl(out, tip, r, r, 8), B.mats.steel);
    const bend = rk.clone().addScaledVector(d, -rk.dot(d)).normalize(); B.put(tube([out, out.clone().addScaledVector(d, -0.25).addScaledVector(bend, 0.1), out.clone().addScaledVector(d, -0.3).addScaledVector(bend, 0.8)], r, 8), B.mats.steel);
  }
  return { reduce: true };
}

// ---------- external fixator: pins above and below the break clamped to a bar outside the limb ----------
function exfix(B, id, p, n) {
  const mesh = B.mesh(id), F = boneFrame(mesh), ax = F.ax, tf = F.tOf(p);
  let sd;
  if (LIMB === 'leg' && id === 'tibia') sd = V(0.62, 0, 0.78); // from the front and inner side (anteromedial)
  else if (LIMB === 'leg' && id === 'femur') sd = V(-1, 0, 0.1); // from the outer side
  else if (LIMB === 'shoulder') sd = V(-1, 0, 0.15);
  else sd = n.clone();
  sd.addScaledVector(ax, -sd.dot(ax)).normalize();
  const scale = clamp(F.len / 36, 0.35, 1), gap = 2.4 * scale, step = 2.8 * scale, lo = F.lo + 1.2 * scale, hi = F.hi - 1.2 * scale;
  let groups = [[tf + gap, tf + gap + step], [tf - gap, tf - gap - step]].map((g) => g.map((t) => clamp(t, lo, hi)));
  // a break near the wrist: the lower pins go into the hand bone (index metacarpal), spanning the wrist
  const span = LIMB === 'hand' && id === 'radius' && tf > F.lo + 0.7 * F.len && B.mesh('metacarpal_2');
  const pins = [], r = clamp(F.midR * 0.24, 0.13, 0.25);
  const pinIn = (m, t, Fm) => { const E = surfaceFrom(m, Fm.lineAt(t), sd, 10); if (!E) return; const far = farSide(m, E.clone().addScaledVector(sd, -0.05), sd.clone().negate(), Fm.midR * 6 + 3) ?? Fm.midR * 2; pins.push({ E, tip: E.clone().addScaledVector(sd, -(far + 0.2)), sk: skinDist(B, E, sd, 12) ?? 2 }); };
  if (span) { const Fm = boneFrame(B.mesh('metacarpal_2')); for (const f of [0.3, 0.62]) pinIn(B.mesh('metacarpal_2'), Fm.lo + f * Fm.len, Fm); groups = [[tf - 3.5, tf - 6]]; }
  for (const g of groups) for (const t of g) pinIn(mesh, t, F);
  if (pins.length < 2) return null;
  const off = Math.max(...pins.map((q) => q.sk)) + 3.6;
  const barPt = (q) => q.E.clone().addScaledVector(sd, off);
  const ends = pins.map(barPt); const a = ends.reduce((x, q) => (F.tOf(q) > F.tOf(x) ? q : x)), b = ends.reduce((x, q) => (F.tOf(q) < F.tOf(x) ? q : x));
  const along = a.clone().sub(b).normalize(), b0 = b.clone().addScaledVector(along, -1.6), a0 = a.clone().addScaledVector(along, 1.6);
  B.put(cyl(b0, a0, 0.55, 0.55, 20), B.mats.carbon);
  for (const e of [a0, b0]) B.put(disc(e, along, 0.56, 0.05, 20), B.mats.clamp);
  for (const q of pins) {
    const onBar = b0.clone().addScaledVector(along, barPt(q).sub(b0).dot(along)), out = onBar.clone().addScaledVector(sd, 0.9);
    B.screw(out, q.tip.clone().sub(out).normalize(), out.distanceTo(q.tip), r, { kind: 'none', thread: clamp((q.E.distanceTo(q.tip) + 0.2) / out.distanceTo(q.tip), 0.1, 0.6), mat: B.mats.steel });
    const cl = new THREE.BoxGeometry(1.5, 1.5, 2.1); cl.applyMatrix4(new THREE.Matrix4().makeBasis(along.clone().cross(sd).normalize(), sd, along).setPosition(onBar)); B.put(cl, B.mats.clamp);
    B.put(disc(onBar.clone().addScaledVector(along.clone().cross(sd).normalize(), 0.8), along.clone().cross(sd).normalize(), 0.35, 0.25, 12), B.mats.hinge);
  }
  return { reduce: true };
}
