// After treatment (v0.32): implants, casts, braces and ligament grafts drawn as real parts.
// Rebuilt after an orthopaedic review of v0.24-v0.31: implants are built to their real shape and sized from the bone
// (not recoloured bone), screws sit in plate holes and stop just past the far cortex, joint replacements cut the
// native joint end away and add the cup, liner, tray and plastic insert. Simplified illustrations, for doctor review.
// Model units are centimetres. Leg: +Y up, +Z front, medial +X (right leg). Hand: fingers +Y. Arm: +X toward the body.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { LIMB, STRUCTURES } from './limbs.js';
import { buildMore, linkedParts } from './operations.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const LEG_FOOT = /^(tibia|fibula|talus|calcaneus|navicular|cuboid|cuneiform|metatarsal|toe|phalan)/;

// ---------- materials ----------
export function makeMaterials(scene) {
  const env = scene.environment || null;
  const metal = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMap: env, envMapIntensity: 1.0, ...extra });
  const mats = {
    ti: metal(0x8e959e, 0.36), // titanium plates, nails, screws, stems
    tiRough: metal(0x7d848d, 0.62), // porous-coated cup shell
    cocr: metal(0xdfe3e8, 0.08, { envMapIntensity: 2.2 }), // mirror-polished bearing surfaces
    steel: metal(0xb8bcc2, 0.25),
    poly: new THREE.MeshStandardMaterial({ color: 0xeeebe2, roughness: 0.6, metalness: 0, envMap: env, envMapIntensity: 0.5 }), // polyethylene
    peek: new THREE.MeshStandardMaterial({ color: 0xe9e1cc, roughness: 0.45 }), // bio-absorbable screw
    hole: new THREE.MeshStandardMaterial({ color: 0x4b5058, roughness: 0.5 }),
    cast: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }),
    shell: new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.55, side: THREE.DoubleSide }),
    strap: new THREE.MeshStandardMaterial({ color: 0x1f2a44, roughness: 0.95, side: THREE.DoubleSide }),
    alu: metal(0xc4c9cf, 0.3),
    hinge: metal(0x50565e, 0.4),
    graft: new THREE.MeshStandardMaterial({ color: 0xf0e4cc, roughness: 0.6, map: fibreTexture() }),
    tunnel: new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.9, transparent: true, opacity: 0.4, depthWrite: false }),
    suture: new THREE.MeshStandardMaterial({ color: 0x2d4fb0, roughness: 0.6 }),
    // v0.51
    anchor: new THREE.MeshStandardMaterial({ color: 0xece4cf, roughness: 0.5 }), // PEEK or bio-composite suture anchor
    drug: new THREE.MeshStandardMaterial({ color: 0x3f8cff, roughness: 0.3, transparent: true, opacity: 0.38, depthWrite: false }),
    glass: new THREE.MeshStandardMaterial({ color: 0xe8f1f8, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, envMap: env }),
    fluid: new THREE.MeshStandardMaterial({ color: 0x9cc6ff, roughness: 0.2, transparent: true, opacity: 0.5, depthWrite: false }),
    hub: new THREE.MeshStandardMaterial({ color: 0x3aa35c, roughness: 0.4, transparent: true, opacity: 0.85 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.7 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 }),
    cement: new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.75, flatShading: false }),
    cage: new THREE.MeshStandardMaterial({ color: 0xd8c9a4, roughness: 0.45 }), // PEEK interbody spacer
    graftChips: new THREE.MeshStandardMaterial({ color: 0xe6d3b0, roughness: 0.95, flatShading: true }),
    carbon: new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.32, metalness: 0.2, envMap: env }),
    clamp: metal(0x9aa3ad, 0.35),
  };
  // how they show in the X-ray view: cement is dense, plastic and carbon hardly show, the drug as a faint cloud (like contrast)
  mats.cement.userData.xdens = 0.8; mats.cage.userData.xdens = 0.03; mats.anchor.userData.xdens = 0.03; mats.carbon.userData.xdens = 0.06;
  mats.drug.userData.xdens = 0.05; mats.glass.userData.xdens = 0.01; mats.fluid.userData.xdens = 0.01; mats.hub.userData.xdens = 0.01; mats.rubber.userData.xdens = 0.01; mats.white.userData.xdens = 0.01; mats.graftChips.userData.xdens = 0.3; mats.suture.userData.xdens = 0.01;
  mats.tiDouble = mats.ti.clone(); mats.tiDouble.side = THREE.DoubleSide; mats.cocrDouble = mats.cocr.clone(); mats.cocrDouble.side = THREE.DoubleSide;
  mats.cast.userData.seeThrough = true; mats.shell.userData.seeThrough = true; mats.strap.userData.seeThrough = true;
  return mats;
}
function fibreTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 64; c.height = 16; const x = c.getContext('2d');
  x.fillStyle = '#f2e8d2'; x.fillRect(0, 0, 64, 16);
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? 'rgba(170,140,100,0.25)' : 'rgba(255,255,255,0.3)'; x.fillRect(0, i, 64, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- bone geometry helpers ----------
// principal axis, centre line and thickness of a bone (cached on the geometry)
export function boneFrame(mesh) {
  const g = mesh.geometry; if (g.userData.frame) return g.userData.frame;
  const P = g.attributes.position.array, n = P.length / 3;
  const c = V(); for (let i = 0; i < P.length; i += 3) { c.x += P[i]; c.y += P[i + 1]; c.z += P[i + 2]; } c.divideScalar(n);
  const C = [0, 0, 0, 0, 0, 0]; // xx xy xz yy yz zz
  for (let i = 0; i < P.length; i += 3) { const x = P[i] - c.x, y = P[i + 1] - c.y, z = P[i + 2] - c.z; C[0] += x * x; C[1] += x * y; C[2] += x * z; C[3] += y * y; C[4] += y * z; C[5] += z * z; }
  let ax = V(0.1, 1, 0.05).normalize();
  for (let k = 0; k < 40; k++) ax = V(C[0] * ax.x + C[1] * ax.y + C[2] * ax.z, C[1] * ax.x + C[3] * ax.y + C[4] * ax.z, C[2] * ax.x + C[4] * ax.y + C[5] * ax.z).normalize();
  if (ax.y < -0.2 || (Math.abs(ax.y) <= 0.2 && ax.x < 0)) ax.negate();
  const e1 = Math.abs(ax.y) < 0.9 ? V(0, 1, 0).cross(ax).normalize() : V(1, 0, 0).cross(ax).normalize(), e2 = ax.clone().cross(e1);
  let lo = Infinity, hi = -Infinity; const T = new Float64Array(n);
  for (let i = 0, j = 0; i < P.length; i += 3, j++) { const t = (P[i] - c.x) * ax.x + (P[i + 1] - c.y) * ax.y + (P[i + 2] - c.z) * ax.z; T[j] = t; lo = Math.min(lo, t); hi = Math.max(hi, t); }
  const NB = 40, bins = Array.from({ length: NB }, () => ({ a: 0, b: 0, m: 0, r: 0 }));
  const bi = (t) => clamp(Math.floor(((t - lo) / (hi - lo)) * NB), 0, NB - 1);
  for (let i = 0, j = 0; i < P.length; i += 3, j++) { const d = V(P[i] - c.x, P[i + 1] - c.y, P[i + 2] - c.z); const B = bins[bi(T[j])]; B.a += d.dot(e1); B.b += d.dot(e2); B.m++; }
  for (const B of bins) if (B.m) { B.a /= B.m; B.b /= B.m; }
  for (let i = 0, j = 0; i < P.length; i += 3, j++) { const d = V(P[i] - c.x, P[i + 1] - c.y, P[i + 2] - c.z); const B = bins[bi(T[j])]; B.r += Math.hypot(d.dot(e1) - B.a, d.dot(e2) - B.b); }
  const tb = (k) => lo + ((k + 0.5) / NB) * (hi - lo);
  for (const B of bins) if (B.m) B.r /= B.m;
  // a quadratic centre line through the middle 60% (the shaft), straight beyond it
  const fit = (key) => { const S = [0, 0, 0, 0, 0], R = [0, 0, 0];
    bins.forEach((B, k) => { if (!B.m || k < NB * 0.2 || k > NB * 0.8) return; const t = tb(k); for (let e = 0; e < 5; e++) S[e] += t ** e; for (let e = 0; e < 3; e++) R[e] += B[key] * t ** e; });
    const M = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
    const det = (A) => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
    const D = det(M) || 1; return [0, 1, 2].map((jj) => det(M.map((r, i) => r.map((x, j) => (j === jj ? R[i] : x)))) / D); };
  const fa = fit('a'), fb = fit('b'), t0 = lo + 0.2 * (hi - lo), t1 = lo + 0.8 * (hi - lo);
  const q = (f, t) => f[0] + f[1] * t + f[2] * t * t, dq = (f, t) => f[1] + 2 * f[2] * t;
  const lineAt = (t) => { const tc = clamp(t, t0, t1), dt = t - tc; return c.clone().addScaledVector(ax, t).addScaledVector(e1, q(fa, tc) + dq(fa, tc) * dt).addScaledVector(e2, q(fb, tc) + dq(fb, tc) * dt); };
  const radiusAt = (t) => { const k = clamp((t - lo) / (hi - lo) * NB - 0.5, 0, NB - 1); const k0 = Math.floor(k), k1 = Math.min(NB - 1, k0 + 1), f = k - k0; return (bins[k0].r || 1) * (1 - f) + (bins[k1].r || 1) * f; };
  const midR = Math.min(...bins.slice(NB * 0.35, NB * 0.65).map((B) => B.r || 99));
  return (g.userData.frame = { c, ax, e1, e2, lo, hi, len: hi - lo, lineAt, radiusAt, midR, tOf: (p) => p.clone().sub(c).dot(ax) });
}
// every crossing of a ray with a bone (local coordinates), nearest first
function hits(mesh, o, d) {
  const r = new THREE.Ray(o.clone(), d.clone().normalize());
  return (mesh.geometry.boundsTree.raycast(r, THREE.DoubleSide) || []).sort((a, b) => a.distance - b.distance);
}
// far side of the bone along a ray that starts inside or on it (within maxD)
function farSide(mesh, o, d, maxD) { const hs = hits(mesh, o, d).filter((h) => h.distance < maxD && h.distance > 0.05); return hs.length ? hs[hs.length - 1].distance : null; }
function nearSide(mesh, o, d, maxD) { const hs = hits(mesh, o, d).filter((h) => h.distance < maxD && h.distance > 0.02); return hs.length ? hs[0].distance : null; }
// surface point seen from outside along -d (d points away from the bone)
function surfaceFrom(mesh, q, d, far = 30) { const h = hits(mesh, q.clone().addScaledVector(d, far), d.clone().negate())[0]; return h ? h.point.clone() : null; }
// least-squares sphere through points
function fitSphere(pts) {
  const A = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], b = [0, 0, 0, 0];
  for (const p of pts) { const row = [2 * p.x, 2 * p.y, 2 * p.z, 1], f = p.lengthSq(); for (let i = 0; i < 4; i++) { b[i] += row[i] * f; for (let j = 0; j < 4; j++) A[i][j] += row[i] * row[j]; } }
  for (let i = 0; i < 4; i++) { let m = i; for (let k = i + 1; k < 4; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
    for (let k = 0; k < 4; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j < 4; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; } }
  const x = b.map((v, i) => v / A[i][i]); const c = V(x[0], x[1], x[2]); return { c, r: Math.sqrt(Math.max(0.01, x[3] + c.lengthSq())) };
}
// ball of the hip or shoulder: the part of the top end furthest from the shaft line
function jointHead(mesh) {
  const g = mesh.geometry; if (g.userData.head) return g.userData.head;
  const F = boneFrame(mesh), P = g.attributes.position.array, cand = [];
  const MEDIAL = LIMB === 'leg' || LIMB === 'shoulder' ? V(1, 0, 0) : null; // the ball of the hip and shoulder is on the inner side
  let best = 0;
  for (let i = 0; i < P.length; i += 3) { const p = V(P[i], P[i + 1], P[i + 2]), t = F.tOf(p); if (t < F.hi - 0.16 * F.len) continue; const rel = p.clone().sub(F.lineAt(t)); if (MEDIAL && rel.dot(MEDIAL) < 0) continue; const off = rel.length(); cand.push([p, off]); best = Math.max(best, off); }
  const far = cand.filter(([, o]) => o > best * 0.72).map(([p]) => p); const c0 = far.reduce((a, p) => a.add(p), V()).divideScalar(far.length || 1);
  let s = { c: c0, r: 2 };
  for (let k = 0; k < 3; k++) { const pts = cand.map(([p]) => p).filter((p) => p.distanceTo(s.c) < (k ? s.r * 1.15 : 3.2)); if (pts.length > 30) s = fitSphere(pts); }
  const tH = F.tOf(s.c), m = s.c.clone().sub(F.lineAt(tH)); m.addScaledVector(F.ax, -m.dot(F.ax)).normalize();
  return (g.userData.head = { c: s.c, r: s.r, m, F });
}

// ---------- mesh builders ----------
// tube along points with a radius per point; flat = [dir, ratio] squashes the section along dir (a flat-wedge stem)
function vtube(pts, radii, seg = 16, flat = null) {
  const pos = [], idx = []; const n = pts.length; let prevN = null;
  for (let i = 0; i < n; i++) {
    const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    let a = flat ? flat[0].clone().addScaledVector(t, -flat[0].dot(t)) : prevN ? prevN.clone().addScaledVector(t, -prevN.dot(t)) : V(t.y, -t.x, 0.3).cross(t);
    if (a.lengthSq() < 1e-6) a = V(1, 0, 0).cross(t); a.normalize(); prevN = a; const b = t.clone().cross(a);
    for (let k = 0; k < seg; k++) { const th = (k / seg) * Math.PI * 2; const p = pts[i].clone().addScaledVector(a, Math.cos(th) * radii[i]).addScaledVector(b, Math.sin(th) * radii[i] * (flat ? flat[1] : 1)); pos.push(p.x, p.y, p.z); }
    if (i) for (let k = 0; k < seg; k++) { const a0 = (i - 1) * seg + k, a1 = (i - 1) * seg + ((k + 1) % seg), b0 = i * seg + k, b1 = i * seg + ((k + 1) % seg); idx.push(a0, b0, a1, a1, b0, b1); }
  }
  // end caps
  for (const [i, s] of [[0, -1], [n - 1, 1]]) { const ci = pos.length / 3; pos.push(pts[i].x, pts[i].y, pts[i].z); for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg); if (s > 0) idx.push(ci, a, b); else idx.push(ci, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// loft of rounded-rectangle sections: each { c, u, v, l, m, d } = centre, sideways and front axes, half-widths toward -u (l) and +u (m), half-depth d
function loft(secs, seg = 32, sq = 4) {
  const pos = [], idx = [], n = secs.length;
  secs.forEach((S, i) => { for (let k = 0; k < seg; k++) { const th = (k / seg) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / sq), y = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / sq);
      const p = S.c.clone().addScaledVector(S.u, x * (x < 0 ? S.l : S.m)).addScaledVector(S.v, y * S.d); pos.push(p.x, p.y, p.z); }
    if (i) for (let k = 0; k < seg; k++) { const a0 = (i - 1) * seg + k, a1 = (i - 1) * seg + ((k + 1) % seg), b0 = i * seg + k, b1 = i * seg + ((k + 1) % seg); idx.push(a0, a1, b0, a1, b1, b0); } });
  for (const [i, sgn] of [[0, -1], [n - 1, 1]]) { const ci = pos.length / 3; pos.push(...secs[i].c.toArray()); for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg); if (sgn > 0) idx.push(ci, a, b); else idx.push(ci, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function cyl(a, b, r, r2 = r, seg = 18) { return vtube([a, b], [r, r2], seg); }
function disc(c, nrm, r, h, seg = 24) { return cyl(c.clone().addScaledVector(nrm, -h / 2), c.clone().addScaledVector(nrm, h / 2), r, r, seg); }
// a closed slab from an outer and an inner copy of the same triangles (cast, brace shells, knee component)
function slab(outer, inner, tri, colors) {
  const n = outer.length / 3, pos = [...outer, ...inner], idx = [];
  for (let t = 0; t < tri.length; t += 3) { idx.push(tri[t], tri[t + 1], tri[t + 2]); idx.push(tri[t] + n, tri[t + 2] + n, tri[t + 1] + n); }
  const ec = new Map(); const key = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k], b = tri[t + ((k + 1) % 3)]; const K = key(a, b); const e = ec.get(K); if (e) e.c++; else ec.set(K, { a, b, c: 1 }); }
  for (const e of ec.values()) if (e.c === 1) idx.push(e.a, e.b, e.b + n, e.a, e.b + n, e.a + n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute([...colors, ...colors], 3));
  g.computeVertexNormals(); return g;
}

export { V, clamp, hits, farSide, nearSide, surfaceFrom, vtube, loft, cyl, disc, slab, jointHead, ConvexGeometry, STRUCTURES };

// ---------- the builder ----------
export class TreatmentBuilder {
  constructor(mgr) { this.m = mgr; this.mats = makeMaterials(mgr.scene); }
  put(g, mat) { return this.m._put(g, mat); }
  linkedParts(list) { return linkedParts(this, list); }
  mesh(id) { return this.m.meshes[id]; }

  // a screw from `head` along `dir`; kind: 'plate' (low head in a plate hole), 'washer', 'cortex', 'peg' (locking peg, no thread)
  screw(head, dir, len, r, { kind = 'cortex', thread = 1, mat = this.mats.ti } = {}) {
    dir = dir.clone().normalize(); const tip = head.clone().addScaledVector(dir, len);
    const core = r * 0.68;
    this.put(cyl(head, tip.clone().addScaledVector(dir, -r * 1.2), core, core, 12), mat);
    this.put(cyl(tip.clone().addScaledVector(dir, -r * 1.2), tip, core, core * 0.2, 12), mat);
    if (kind !== 'peg' && thread > 0) { // the thread: a helix over the threaded length (thread = fraction from the tip)
      const a = Math.abs(dir.y) < 0.9 ? V(0, 1, 0).cross(dir).normalize() : V(1, 0, 0).cross(dir).normalize(), b = dir.clone().cross(a);
      const L = len * thread - r * 0.8, pitch = r * 1.1, turns = Math.max(1, L / pitch), pts = [];
      const start = tip.clone().addScaledVector(dir, -r * 0.8 - L);
      for (let i = 0; i <= turns * 10; i++) { const th = (i / 10) * Math.PI * 2; pts.push(start.clone().addScaledVector(dir, (i / 10) * pitch).addScaledVector(a, Math.cos(th) * core * 1.05).addScaledVector(b, Math.sin(th) * core * 1.05)); }
      this.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length, r * 0.17, 4, false), mat);
    }
    if (kind === 'plate') this.put(cyl(head.clone().addScaledVector(dir, -r * 0.55), head.clone().addScaledVector(dir, r * 0.15), r * 1.55, r * 1.35), mat);
    else if (kind === 'washer') { this.put(disc(head.clone().addScaledVector(dir, -0.04), dir, r * 1.75, 0.08), mat); this.put(cyl(head.clone().addScaledVector(dir, -0.45 * r - 0.08), head.clone().addScaledVector(dir, -0.08), r * 1.2, r * 1.2), mat); }
    else if (kind === 'cortex') this.put(cyl(head.clone().addScaledVector(dir, -r * 0.7), head, r * 1.45, r * 1.45), mat);
    else if (kind === 'peg') this.put(cyl(head.clone().addScaledVector(dir, -r * 0.3), head.clone().addScaledVector(dir, r * 0.4), r * 1.25, r * 1.0), mat);
  }

  build(id, inj, p, n, ctx = {}) {
    if (inj.type >= 101) return buildMore(this, id, inj, p, n, ctx);
    const T = inj.type, F = boneFrame(this.mesh(id));
    if (T === 61) return this.plate(id, p, n, F);
    if (T === 62) return this.nail(id, p, F);
    if (T === 63) return this.screws(id, p, n, F);
    if (T === 64) return this.cast(id, p);
    if (T === 65) return this.brace(id, p);
    if (T === 67) return this.replace(id, p, F);
    return null;
  }

  // ---- plate and screws ----
  plate(id, p, n, F) {
    const mesh = this.mesh(id), ax = F.ax, tf = F.tOf(p);
    let sd = n.clone().addScaledVector(ax, -n.dot(ax));
    if (id === 'clavicle') sd = V(0, 1, 0).addScaledVector(ax, -ax.y); // collarbone plates sit on top
    if (sd.lengthSq() < 0.01) sd = F.e1.clone(); sd.normalize(); const w = ax.clone().cross(sd).normalize();
    const diam = 2 * F.midR, rel = (tf - F.lo) / F.len;
    const nearEnd = rel < 0.24 ? -1 : rel > 0.76 ? 1 : 0; // a break near a joint gets a plate with a wider head at that end
    const width = clamp(diam * 0.52, 0.7, 1.4), thick = clamp(width * 0.27, 0.18, 0.4), spacing = width * 1.15 + 0.25;
    const L = clamp(diam * 6, 5.5, 15) + (nearEnd ? 1.5 : 0);
    const margin = id === 'fibula' ? 0.4 : id === 'radius' ? 1.5 : 1.0;
    let t0, t1; // along the axis; the head (if any) is at t1 side when nearEnd = 1, t0 side when -1
    if (nearEnd > 0) { t1 = F.hi - margin; t0 = t1 - L; } else if (nearEnd < 0) { t0 = F.lo + margin; t1 = t0 + L; } else { t0 = tf - L / 2; t1 = tf + L / 2; }
    t0 = Math.max(t0, F.lo + 0.3); t1 = Math.min(t1, F.hi - 0.3);
    const headT = nearEnd > 0 ? t1 : nearEnd < 0 ? t0 : null, headLen = 2.2;
    const headW = nearEnd ? clamp(F.radiusAt(headT - nearEnd * 1.2) * 2 * 0.85, width * 1.3, 2.6) : width;
    const NS = 44, NW = 7, rows = [];
    for (let i = 0; i <= NS; i++) {
      const t = t0 + ((t1 - t0) * i) / NS; const c = F.lineAt(t);
      const dh = headT == null ? 99 : Math.abs(headT - t);
      let hw = dh < headLen ? THREE.MathUtils.lerp(headW, width, THREE.MathUtils.smoothstep(dh, headLen * 0.55, headLen)) / 2 : width / 2;
      const endD = Math.min(t - t0, t1 - t); hw *= endD < 0.35 ? 0.62 + 0.38 * Math.sqrt(endD / 0.35) : 1; // rounded ends
      if (headT == null || dh > headLen) hw *= 0.9 + 0.1 * Math.cos(((t - t0) / spacing) * Math.PI * 2); // waisted between holes
      const row = [];
      for (let k = 0; k < NW; k++) { const off = (k / (NW - 1) - 0.5) * 2 * hw; const q = c.clone().addScaledVector(w, off); const s = surfaceFrom(mesh, q, sd); row.push(s ? s.clone().sub(q).dot(sd) : null); }
      rows.push({ t, c, hw, row });
    }
    // fill misses and smooth the height map (pre-contoured plates are smooth)
    const H = rows.map((r) => { const ok = r.row.filter((v) => v != null); const m = ok.length ? ok.reduce((a, b) => a + b) / ok.length : F.radiusAt(r.t); return r.row.map((v) => (v == null ? m : v)); });
    const Hs = H.map((r, i) => r.map((_, k) => { let s = 0, m = 0; for (let di = -3; di <= 3; di++) { const rr = H[i + di]; if (!rr) continue; for (let dk = -1; dk <= 1; dk++) { if (rr[k + dk] == null) continue; s += rr[k + dk]; m++; } } return s / m; }));
    // the plate rides on the highest point of each cross-row (so it does not dip into the bone)
    const bottom = (i, k) => { const r = rows[i]; const off = (k / (NW - 1) - 0.5) * 2 * r.hw; const h = Math.max(Hs[i][k], Math.max(...Hs[i]) - 0.25) + 0.04; return r.c.clone().addScaledVector(w, off).addScaledVector(sd, h); };
    const pos = [], idx = [], NR = NS + 1;
    for (let i = 0; i < NR; i++) for (let k = 0; k < NW; k++) { const b = bottom(i, k); pos.push(b.x, b.y, b.z); }
    for (let i = 0; i < NR; i++) for (let k = 0; k < NW; k++) { const b = bottom(i, k); const edge = k === 0 || k === NW - 1 ? 0.75 : 1; b.addScaledVector(sd, thick * edge); pos.push(b.x, b.y, b.z); }
    const tri = [];
    for (let i = 0; i < NS; i++) for (let k = 0; k < NW - 1; k++) { const a = i * NW + k; tri.push(a, a + 1, a + NW, a + 1, a + NW + 1, a + NW); }
    const outer = pos.slice(NR * NW * 3), inner = pos.slice(0, NR * NW * 3);
    this.put(slab(outer, inner, tri), this.mats.tiDouble);
    // holes and screws
    const plateTop = (t, off) => { const i = clamp(Math.round(((t - t0) / (t1 - t0)) * NS), 0, NS); const kf = clamp((off / (2 * rows[i].hw) + 0.5) * (NW - 1), 0, NW - 1); return bottom(i, Math.round(kf)).addScaledVector(sd, thick); };
    const sr = clamp(width * 0.2, 0.13, 0.25); const holes = [];
    const shaftStart = headT == null ? t0 : nearEnd > 0 ? t0 : t0 + headLen, shaftEnd = headT == null ? t1 : nearEnd > 0 ? t1 - headLen : t1;
    for (let t = shaftStart + spacing * 0.55; t < shaftEnd - spacing * 0.3; t += spacing) holes.push({ t, off: 0, kind: 'shaft' });
    if (headT != null) { const nH = headW > 1.8 ? 4 : 3; const th = headT - nearEnd * 0.8; for (let j = 0; j < nH; j++) holes.push({ t: th - nearEnd * (j % 2) * 0.35, off: ((j + 0.5) / nH - 0.5) * headW * 0.78, kind: 'head' }); holes.push({ t: headT - nearEnd * 1.55, off: 0, kind: 'head2' }); }
    for (const h of holes) {
      const top = plateTop(h.t, h.off), dir = sd.clone().negate();
      if (h.kind === 'head') dir.addScaledVector(ax, nearEnd * (id === 'fibula' ? -0.25 : 0.32)).normalize(); // pegs aim under the joint surface; in the outer ankle bone, away from the joint // locking pegs aim toward the joint, under the joint surface
      const empty = h.kind === 'shaft' && Math.abs(h.t - tf) < spacing * 0.6; // leave the hole over the break empty
      if (empty) { this.put(disc(top.clone().addScaledVector(sd, 0.005), sd, sr * 1.2, 0.01), this.mats.hole); continue; }
      const startIn = top.clone().addScaledVector(dir, thick + 0.05);
      const far = farSide(mesh, startIn, dir, diam * 1.8 + 2);
      if (far == null) { this.put(disc(top.clone().addScaledVector(sd, 0.005), sd, sr * 1.2, 0.01), this.mats.hole); continue; }
      const len = thick + 0.05 + (h.kind === 'shaft' || h.kind === 'head2' ? far + 0.15 : Math.max(0.6, far - 0.25));
      this.screw(top, dir, len, sr, { kind: h.kind === 'head' ? 'peg' : 'plate' });
    }
    return { reduce: true };
  }

  // ---- intramedullary nail with locking screws ----
  nail(id, p, F) {
    const mesh = this.mesh(id), ax = F.ax, diam = 2 * F.midR;
    const r = clamp(diam * (id === 'femur' ? 0.22 : 0.27), 0.22, 0.6);
    const tm = (F.lo + F.hi) / 2, mid = F.lineAt(tm);
    const straightL = id === 'humerus' || id === 'radius' || id === 'ulna' || id === 'fibula';
    const upExit = farSide(mesh, mid, straightL ? ax : F.lineAt(tm + 1).sub(mid), F.len) ?? F.len / 2; // entry at the top end
    const tTop = tm + upExit - 0.05;
    const downExit = farSide(mesh, mid, straightL ? ax.clone().negate() : F.lineAt(tm - 1).sub(mid), F.len) ?? F.len / 2;
    const stopShort = id === 'femur' ? 1.8 : id === 'humerus' ? 4.5 : 1.4;
    const tBot = tm - downExit + stopShort;
    const pts = []; const N = 30;
    let entry = null; if (id === 'humerus') { const H = jointHead(mesh); entry = surfaceFrom(mesh, H.c.clone().addScaledVector(H.m, -H.r * 0.35), ax, 12); if (entry) entry.addScaledVector(ax, -0.45); } // countersunk under the cartilage
    const ant = V(0, 0, 1);
    const straight = id === 'humerus' || id === 'radius' || id === 'ulna' || id === 'fibula';
    for (let i = 0; i <= N; i++) { const t = tBot + ((tTop - tBot) * i) / N; const q = straight ? mid.clone().addScaledVector(ax, t - tm) : F.lineAt(t);
      if (entry) { const f = (t - tBot) / (tTop - tBot); const bot = mid.clone().addScaledVector(ax, tBot - tm); q.copy(bot.lerp(entry, f)); }
      if (id === 'tibia') { const f = THREE.MathUtils.smoothstep(t, tTop - 5, tTop); q.addScaledVector(ant, f * f * 0.9); q.addScaledVector(ax, -f * 0.25); } // Herzog bend: entry in front of the plateau
      pts.push(q); }
    const curve = new THREE.CatmullRomCurve3(pts);
    this.put(new THREE.TubeGeometry(curve, 80, r, 16, false), this.mats.ti);
    // rounded tip and end cap
    this.put(new THREE.SphereGeometry(r, 16, 10).translate(...pts[0].toArray()), this.mats.ti);
    this.put(disc(pts[N], curve.getTangent(1), r * 1.02, 0.12), this.mats.ti);
    // locking screws, heads on the lateral side
    const lat = (id === 'femur' || id === 'tibia' || id === 'fibula' || id === 'humerus') && (LIMB === 'leg' || LIMB === 'shoulder') ? V(-1, 0, 0) : F.e1.clone();
    lat.addScaledVector(ax, -lat.dot(ax)).normalize();
    const sr = clamp(r * 0.5, 0.15, 0.25);
    const lock = (t, dir, intoHead = false) => { const c = curve.getPoint(clamp((t - tBot) / (tTop - tBot), 0, 1)); dir = dir.clone().normalize();
      const lim = F.radiusAt(t) * 2.6 + 1;
      const a = nearSide(mesh, c.clone().addScaledVector(dir, lim), dir.clone().negate(), lim); const b = farSide(mesh, c, dir.clone().negate(), lim); if (a == null || b == null) return;
      const head = c.clone().addScaledVector(dir, lim - a);
      this.screw(head, dir.clone().negate(), (lim - a) + b + (intoHead ? -0.5 : 0.15), sr, { kind: 'cortex' }); };
    if (id === 'humerus') { const H = jointHead(mesh); lat.copy(H.m).negate(); }
    lock(tBot + 1.0, lat); lock(tBot + 2.6, lat);
    if (id === 'femur') lock(tTop - 5, lat.clone().addScaledVector(ax, 0.9)); // oblique screw toward the lesser trochanter
    else if (id === 'humerus') { lock(tTop - 1.8, lat.clone().addScaledVector(ax, -0.15), true); lock(tTop - 3.2, lat.clone().addScaledVector(ax, -0.15).addScaledVector(ant, 0.4), true); }
    else { lock(tTop - 2.0, lat); lock(tTop - 3.6, lat.clone().addScaledVector(ant, 0.5)); }
    return { reduce: true };
  }

  // ---- screws ----
  screws(id, p, n, F) {
    const mesh = this.mesh(id);
    if ((id === 'femur' || id === 'humerus') && F.tOf(p) > F.hi - 0.25 * F.len) return this.neckScrews(id, F);
    const diam = 2 * F.midR, ax = F.ax; const dir = n.clone().negate(); dir.addScaledVector(ax, -dir.dot(ax)).normalize(); // across the bone, parallel to the joint
    const sr = clamp(diam * 0.11, 0.12, 0.33);
    const w = ax.clone().cross(dir).normalize(); const count = diam > 1.6 ? 3 : 2;
    for (let j = 0; j < count; j++) {
      const off = (j - (count - 1) / 2) * sr * 5.5; const q = p.clone().addScaledVector(id === 'tibia' && F.tOf(p) > F.hi - 0.2 * F.len ? w : ax, off);
      const s = surfaceFrom(mesh, q, dir.clone().negate(), 6) || q; const far = farSide(mesh, s.clone().addScaledVector(dir, 0.05), dir, diam * 3 + 4); if (far == null) continue;
      this.screw(s, dir, far + 0.2, sr, { kind: 'washer', thread: 0.45 });
    }
    return { reduce: true };
  }
  // 3 parallel cannulated screws up the femoral neck (inverted triangle), or 2 into the humeral head
  neckScrews(id, F) {
    const mesh = this.mesh(id), H = jointHead(mesh), ax = F.ax;
    const d = ax.clone().multiplyScalar(Math.cos(THREE.MathUtils.degToRad(id === 'femur' ? 54 : 45))).addScaledVector(H.m, Math.sin(THREE.MathUtils.degToRad(id === 'femur' ? 54 : 45))).normalize();
    const inf = ax.clone().negate().addScaledVector(d, ax.dot(d)).normalize(), ap = d.clone().cross(inf).normalize();
    const R = H.r, sr = clamp(R * 0.16, 0.25, 0.37);
    const offs = [[0.42, 0], [-0.3, 0.36], [-0.3, -0.36]];
    for (const [u, v] of offs) {
      const c = H.c.clone().addScaledVector(inf, u * R).addScaledVector(ap, v * R);
      const tipD = nearSide(mesh, c, d, R * 2) ?? R * 0.9; const back = farSide(mesh, c, d.clone().negate(), 16); if (back == null) continue;
      const head = c.clone().addScaledVector(d, -back);
      this.screw(head, d, back + tipD - 0.5, sr, { kind: 'washer', thread: 0.25 });
    }
    return { reduce: true };
  }

  // ---- joint replacement ----
  replace(id, p, F) {
    const top = F.tOf(p) > (F.lo + F.hi) / 2;
    if (id === 'femur' && top) return this.hipReplacement(id, F);
    if (id === 'humerus' && top) return this.shoulderReplacement(id, F);
    if (id === 'femur') return this.kneeFemoral(id, F);
    if (id === 'tibia' && top) return this.kneeTibial(id, F);
    return this.genericReplacement(id, p, F);
  }
  stem(F, from, len, r0, r1, flatDir) {
    const pts = [], radii = []; const tFrom = F.tOf(from);
    for (let i = 0; i <= 16; i++) { const f = i / 16; const t = tFrom - 1.2 - f * len; const q = F.lineAt(t); const b = Math.max(0, 1 - f * 4); pts.push(q.lerp(from, b * b)); radii.push(THREE.MathUtils.lerp(r0, r1, Math.pow(f, 0.8))); }
    pts.unshift(from.clone()); radii.unshift(r0 * 0.9);
    this.put(vtube(pts, radii, 18, [flatDir, 0.62]), this.mats.ti);
    this.put(new THREE.SphereGeometry(radii[radii.length - 1], 12, 8).translate(...pts[pts.length - 1].toArray()), this.mats.ti);
  }
  // tapered-wedge femoral stem: straight outer edge with a shoulder, inner edge curving down from the neck along the calcar,
  // flat front to back, rough (bone-ingrowth) coating on the top third, polished below; returns where the neck leaves it
  hipStem(F, cut, med) {
    const t0 = F.tOf(cut) + 0.3, L = 13, Lm = 6.5, sections = [];
    const O = F.lineAt(t0), mc = V(med.x, med.y, med.z * 0.3).normalize(), M = Math.max(cut.clone().sub(O).dot(mc) + 0.35, Math.min(0.95, F.radiusAt(t0 - 3) * 0.55) * 2.1); // inner edge starts under the neck cut
    const rTop = Math.min(0.95, F.radiusAt(t0 - 3) * 0.55);
    for (let i = 0; i <= 26; i++) { const s = (i / 26) * L, t = t0 - s, c = F.lineAt(t);
      const u = V(med.x, med.y, med.z * 0.3).addScaledVector(F.ax, -med.dot(F.ax)).normalize(), v = F.ax.clone().cross(u).normalize();
      const f = s / L, tip = f > 0.9 ? Math.sqrt(Math.max(0.02, 1 - ((f - 0.9) / 0.1) ** 2)) : 1;
      const l = (rTop - (rTop - 0.32) * f) * tip; // outer (lateral) edge: straight taper
      const curve = s < Lm ? (1 - s / Lm) ** 2.2 : 0; const m = (rTop * 0.95 - (rTop * 0.95 - 0.32) * f) * tip + (M - rTop * 0.95) * curve; // inner edge: calcar curve
      const d = (0.62 - 0.3 * f) * tip; sections.push({ c, u, v, l, m, d, s }); }
    const k = sections.findIndex((S) => S.s > L * 0.34);
    this.put(loft(sections.slice(0, k + 1)), this.mats.tiRough);
    this.put(loft(sections.slice(k)), this.mats.ti);
    const top = sections[0]; return top.c.clone().addScaledVector(top.u, top.m * 0.55);
  }
  hipReplacement(id, F) {
    const mesh = this.mesh(id), H = jointHead(mesh), ax = F.ax;
    const d = ax.clone().multiplyScalar(Math.cos(THREE.MathUtils.degToRad(48))).addScaledVector(H.m, Math.sin(THREE.MathUtils.degToRad(48))).normalize();
    const cut = H.c.clone().addScaledVector(d, -(H.r + 1.0)); // neck cut: head and most of the neck removed
    const rB = clamp(H.r * 0.72, 1.4, 1.8); // 28-36 mm ball
    // stem: shoulder at the cut, tapering down the canal (flat wedge, wide side to the side)
    const flat = H.m.clone().addScaledVector(ax, -H.m.dot(ax)).normalize();
    const neckBase = this.hipStem(F, cut, flat);
    this.put(cyl(neckBase, H.c.clone().addScaledVector(d, -rB * 0.4), 0.55, 0.42), this.mats.ti); // neck and taper
    this.put(new THREE.SphereGeometry(rB, 40, 28).translate(...H.c.toArray()), this.mats.cocr); // ball
    // cup: porous metal shell + white plastic liner, inclined ~40 degrees, anteverted ~15 degrees
    const lat = H.m.clone().negate(); const o = ax.clone().negate().multiplyScalar(Math.cos(THREE.MathUtils.degToRad(45))).addScaledVector(lat, Math.sin(THREE.MathUtils.degToRad(45))).addScaledVector(V(0, 0, 1), 0.27).normalize();
    const rC = clamp(H.r * 1.1, rB + 0.55, rB + 1.1), q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), o);
    const hemi = (r, mat, side) => { const g = new THREE.SphereGeometry(r, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2); g.applyQuaternion(q); g.translate(...H.c.toArray()); const m = this.put(g, mat); if (side) { m.material = mat.clone(); m.material.side = side; } return m; };
    hemi(rC, this.mats.tiRough, THREE.FrontSide);
    hemi(rB + 0.06, this.mats.poly, THREE.BackSide);
    const ring = (r0, r1, mat) => { const g = new THREE.RingGeometry(r0, r1, 48); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), o)); g.translate(...H.c.toArray()); const m = this.put(g, mat); m.material = mat.clone(); m.material.side = THREE.DoubleSide; };
    ring(rB + 0.06, rC - 0.12, this.mats.poly); ring(rC - 0.12, rC, this.mats.tiRough);
    return { cut: { p: cut, n: d } };
  }
  shoulderReplacement(id, F) {
    const mesh = this.mesh(id), H = jointHead(mesh), ax = F.ax;
    const d = ax.clone().multiplyScalar(Math.cos(THREE.MathUtils.degToRad(45))).addScaledVector(H.m, Math.sin(THREE.MathUtils.degToRad(45))).normalize();
    const h = clamp(H.r * 0.75, 1.3, 2.0); const cutD = H.r - h; const cut = H.c.clone().addScaledVector(d, -cutD); // anatomic neck cut, on the outer side of the ball's centre
    const rHead = H.r * 0.98;
    const cap = new THREE.SphereGeometry(rHead, 40, 20, 0, Math.PI * 2, 0, Math.acos(clamp(-cutD / rHead, -0.95, 0.9)));
    cap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)); cap.translate(...H.c.toArray());
    this.put(cap, this.mats.cocr);
    const baseR = Math.sqrt(Math.max(0.1, rHead * rHead - cutD * cutD)); this.put(disc(cut.clone().addScaledVector(d, 0.04), d, baseR, 0.08, 40), this.mats.cocr);
    const flat = H.m.clone(); this.stem(F, cut.clone().addScaledVector(d, -0.9), 8, 0.6, 0.28, flat);
    // plastic glenoid component on the socket of the shoulder blade
    const sc = this.mesh('scapula');
    if (sc) { const r = sc.geometry.boundsTree.closestPointToPoint(H.c.clone()); const gp = r.point; const gn = H.c.clone().sub(gp).normalize();
      this.put(disc(gp.clone().addScaledVector(gn, 0.18), gn, 1.25, 0.36, 32), this.mats.poly);
      this.put(cyl(gp, gp.clone().addScaledVector(gn, -1.0), 0.28, 0.2), this.mats.poly); }
    return { cut: { p: cut, n: d } };
  }
  kneeFemoral(id, F) {
    const mesh = this.mesh(id), g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const P = g.attributes.position.array, ymin = g.boundingBox.min.y;
    let x0 = Infinity, x1 = -Infinity, zc = 0, m = 0;
    for (let i = 0; i < P.length; i += 3) if (P[i + 1] < ymin + 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); zc += P[i + 2]; m++; }
    zc /= m; const wid = x1 - x0, xc = (x0 + x1) / 2, cy = ymin + 2.4;
    const ant = this.mesh('patella') ? Math.sign(boneFrame(this.mesh('patella')).c.z - zc) || 1 : 1;
    const NX = 26, NT = 64, th0 = -105, th1 = 118, grid = [];
    for (let j = 0; j <= NT; j++) { const th = THREE.MathUtils.degToRad(th0 + ((th1 - th0) * j) / NT); const dir = V(0, -Math.cos(th), Math.sin(th) * ant); const row = [];
      const narrow = th > 1.6 ? 0.08 + 0.1 * (th - 1.6) : 0.05;
      for (let k = 0; k <= NX; k++) { const x = x0 + wid * (narrow + (1 - 2 * narrow) * (k / NX)); const o = V(x, cy, zc); const s = surfaceFrom(mesh, o, dir, 12);
        const notch = th < THREE.MathUtils.degToRad(15) && Math.abs(x - xc - wid * 0.02) < wid * 0.12; // open box between the condyles
        row.push(s && !notch ? { s, dir } : null); }
      grid.push(row); }
    const outer = [], inner = [], tri = [], at = new Map();
    const vi = (j, k) => { const K = j * 1000 + k; if (at.has(K)) return at.get(K); const c = grid[j][k]; const o = c.s.clone().addScaledVector(c.dir, 0.38), n = c.s.clone().addScaledVector(c.dir, -0.05); const i = outer.length / 3; outer.push(...o.toArray()); inner.push(...n.toArray()); at.set(K, i); return i; };
    for (let j = 0; j < NT; j++) for (let k = 0; k < NX; k++) { const a = grid[j][k], b = grid[j][k + 1], c = grid[j + 1][k], dd = grid[j + 1][k + 1]; if (!a || !b || !c || !dd) continue;
      tri.push(vi(j, k), vi(j + 1, k), vi(j, k + 1), vi(j, k + 1), vi(j + 1, k), vi(j + 1, k + 1)); }
    if (tri.length) { this.put(slab(outer, inner, tri), this.mats.cocrDouble); }
    this.patellaButton(ant);
    return { femurBottom: ymin - 0.38 };
  }
  // kneecap resurfacing: back of the kneecap cut flat, a white plastic dome with three short pegs fixed to it
  patellaButton(ant) {
    const pm = this.mesh('patella'); if (!pm) return;
    const P = pm.geometry.attributes.position.array, back = V(0, 0, -ant); let c = V(), n = 0;
    for (let i = 0; i < P.length; i += 3) { c.x += P[i]; c.y += P[i + 1]; c.z += P[i + 2]; n++; } c.divideScalar(n);
    let far = -Infinity; for (let i = 0; i < P.length; i += 3) far = Math.max(far, (P[i + 2] - c.z) * back.z);
    const base = c.clone().addScaledVector(back, far - 0.35), r = 1.35, h = 0.75; // about 3.5 mm of bone removed, 27 mm button
    const dome = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2); dome.scale(r, h, r);
    dome.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), back)); dome.translate(...base.toArray());
    this.put(dome, this.mats.poly); this.put(disc(base, back, r, 0.04, 36), this.mats.poly);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5, q = base.clone().add(V(Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0));
      this.put(cyl(q, q.clone().addScaledVector(back, -0.6), 0.2, 0.17, 12), this.mats.poly); }
  }
  kneeTibial(id, F) {
    const mesh = this.mesh(id), g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const P = g.attributes.position.array, ymax = g.boundingBox.max.y, yc = ymax - 1.8;
    let cx = 0, cz = 0, m = 0; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1] - yc) < 0.4) { cx += P[i]; cz += P[i + 2]; m++; } cx /= m; cz /= m;
    const NB = 64, rad = new Array(NB).fill(0);
    for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1] - yc) < 0.4) { const a = Math.atan2(P[i + 2] - cz, P[i] - cx); const b = Math.floor(((a + Math.PI) / (2 * Math.PI)) * NB) % NB; rad[b] = Math.max(rad[b], Math.hypot(P[i] - cx, P[i + 2] - cz)); }
    for (let k = 0; k < NB; k++) if (!rad[k]) { let a = k, b = k; while (!rad[(a + NB) % NB]) a--; while (!rad[b % NB]) b++; rad[k] = (rad[(a + NB) % NB] + rad[b % NB]) / 2; }
    const rs = rad.map((_, k) => (rad[(k + NB - 1) % NB] + 2 * rad[k] + rad[(k + 1) % NB]) / 4 * 0.95);
    const fem = this.mesh('femur'); let yTop = yc + 1.3; if (fem) { if (!fem.geometry.boundingBox) fem.geometry.computeBoundingBox(); yTop = Math.max(yc + 1.0, fem.geometry.boundingBox.min.y - 0.34); }
    const prism = (y0, y1, mat, dish = 0) => { const pos = [], idx = [];
      for (let k = 0; k < NB; k++) { const a = -Math.PI + ((k + 0.5) / NB) * 2 * Math.PI, x = cx + Math.cos(a) * rs[k], z = cz + Math.sin(a) * rs[k]; pos.push(x, y0, z, x, y1, z); }
      const c0 = pos.length / 3; pos.push(cx, y0, cz, cx, y1 - dish, cz);
      for (let k = 0; k < NB; k++) { const a = k * 2, b = ((k + 1) % NB) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); idx.push(c0, b, a); idx.push(c0 + 1, a + 1, b + 1); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals(); this.put(gg, mat); };
    prism(yc, yc + 0.3, this.mats.ti); // metal tray on the cut bone
    prism(yc + 0.3, yTop, this.mats.poly, 0.18); // plastic insert (the new cartilage)
    const c = V(cx, yc, cz); this.put(cyl(c, c.clone().add(V(0, -4.2, 0)), 0.75, 0.38), this.mats.ti); // keel
    for (const s of [-1, 1]) this.put(new THREE.BoxGeometry(1.4, 2.2, 0.16).translate(cx + s * 0.75, yc - 1.1, cz).rotateY(0), this.mats.ti);
    return { cut: { p: V(cx, yc, cz), n: V(0, 1, 0) } };
  }
  genericReplacement(id, p, F) {
    const mesh = this.mesh(id), top = F.tOf(p) > (F.lo + F.hi) / 2, dir = top ? F.ax.clone() : F.ax.clone().negate();
    const end = F.lineAt(top ? F.hi : F.lo); const cutP = end.clone().addScaledVector(dir, -clamp(F.len * 0.08, 0.8, 2.2));
    const r = F.radiusAt(F.tOf(cutP)) * 0.95;
    const cap = new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.75, 1);
    cap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir)); cap.translate(...cutP.toArray()); this.put(cap, this.mats.cocr);
    this.put(disc(cutP, dir, r, 0.1, 32), this.mats.cocr);
    if (F.len > 10) this.put(cyl(cutP, cutP.clone().addScaledVector(dir, -Math.min(8, F.len * 0.35)), r * 0.35, r * 0.18), this.mats.ti);
    void mesh; return { cut: { p: cutP, n: dir } };
  }

  // ---- skin-hugging parts (cast, brace) ----
  // skin triangles inside the limits, with edges clamped straight; outward-facing layer only
  skinPart(test, push0, push1, colorAt, smooth = 0) {
    const skin = this.mesh('skin'); if (!skin) return null;
    const g = skin.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array;
    if (!g.userData.slices) { const sl = new Map(); for (let i = 0; i < P.length; i += 3) { const k = Math.round(P[i + 1]); const s = sl.get(k) || [0, 0, 0]; s[0] += P[i]; s[1] += P[i + 2]; s[2]++; sl.set(k, s); } g.userData.slices = sl; }
    const sl = g.userData.slices; const ctr = (y) => { const s = sl.get(Math.round(y)); return s ? [s[0] / s[2], s[1] / s[2]] : [0, 0]; };
    const outward = (i) => { const [cx, cz] = ctr(P[i * 3 + 1]); const dx = P[i * 3] - cx, dz = P[i * 3 + 2] - cz, l = Math.hypot(dx, dz) || 1; return (N[i * 3] * dx + N[i * 3 + 2] * dz) / l > -0.35; };
    const outer = [], inner = [], tri = [], colors = [], map = new Map();
    const vert = (i, inside) => { const K = i * 2 + (inside ? 0 : 1); if (map.has(K)) return map.get(K);
      const q = test.clamp(V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); const nv = V(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
      const k = outer.length / 3; outer.push(...q.clone().addScaledVector(nv, push1).toArray()); inner.push(...q.clone().addScaledVector(nv, push0).toArray());
      if (colorAt) colors.push(...colorAt(q)); map.set(K, k); return k; };
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2];
      if (!outward(a) || !outward(b) || !outward(c)) continue;
      const ins = [a, b, c].map((i) => test.inside(V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])));
      if (!ins.some(Boolean)) continue; if (test.drop && test.drop(V((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3))) continue;
      tri.push(vert(a, ins[0]), vert(b, ins[1]), vert(c, ins[2])); }
    if (!tri.length) return null;
    if (smooth) { // a cast is smooth, not shaped like the skin under it: relax the surface, keeping its edges
      const nb = Array.from({ length: outer.length / 3 }, () => new Set()), ec = new Map();
      for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k], b = tri[t + ((k + 1) % 3)]; nb[a].add(b); nb[b].add(a); const K = a < b ? a + ',' + b : b + ',' + a; ec.set(K, (ec.get(K) || 0) + 1); }
      const edge = new Set(); for (const [K, c] of ec) if (c === 1) K.split(',').forEach((v) => edge.add(+v));
      for (const arr of [outer, inner]) for (let it = 0; it < smooth; it++) { const nxt = arr.slice();
        nb.forEach((ns, i) => { if (edge.has(i) || !ns.size) return; let x = 0, y = 0, z = 0; for (const j of ns) { x += arr[j * 3]; y += arr[j * 3 + 1]; z += arr[j * 3 + 2]; } const m = ns.size;
          nxt[i * 3] = arr[i * 3] * 0.4 + 0.6 * x / m; nxt[i * 3 + 1] = arr[i * 3 + 1] * 0.4 + 0.6 * y / m; nxt[i * 3 + 2] = arr[i * 3 + 2] * 0.4 + 0.6 * z / m; });
        for (let i = 0; i < arr.length; i++) arr[i] = nxt[i]; }
    }
    return slab(outer, inner, tri, colorAt ? colors : null);
  }
  cast(id, p) {
    // extent: joint above and below. Leg: below the knee to the toes' knuckles. Hand: below the elbow to the palm crease, thumb free.
    const bb = (k) => { const m = this.mesh(k); if (!m) return null; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return m.geometry.boundingBox; };
    const planes = []; // [point, outward normal]: the cast stays on the inner side of each
    const add = (pt, nrm) => planes.push([pt, nrm.normalize()]);
    if (LIMB === 'leg') {
      const tb = bb('tibia'), mt = bb('metatarsal_1');
      add(V(0, LEG_FOOT.test(id) && tb ? tb.max.y - 5 : Math.min(p.y + 16, 34), 0), V(0, 1, 0));
      if (mt) add(V(0, mt.min.y, mt.max.z - 1.4), V(0, 0.2, 1)); // toes free from the knuckles of the toes
    } else if (LIMB === 'hand') {
      const mc = bb('metacarpal_2'), t0 = bb('metacarpal_1');
      add(V(0, mc ? mc.max.y - 2.3 : p.y + 8, 0), V(0, 1, 0.12));
      if (t0) add(V(t0.min.x + 1.0, t0.min.y + 0.6, 0), V(1, 0.9, 0)); // around the thumb
    } else { add(V(0, p.y + 11, 0), V(0, 1, 0)); add(V(0, p.y - 13, 0), V(0, -1, 0)); }
    const dist = (q, [pt, nrm]) => q.clone().sub(pt).dot(nrm);
    const test = { inside: (q) => planes.every((pl) => dist(q, pl) <= 0),
      clamp: (q) => { q = q.clone(); for (let k = 0; k < 3; k++) for (const pl of planes) { const d = dist(q, pl); if (d > 0) q.addScaledVector(pl[1], -d); } return q; } };
    const col = new THREE.Color(0x3b6fb6), white = new THREE.Color(0xf1f0ea);
    const colorAt = (q) => { const e = Math.min(...planes.map((pl) => -dist(q, pl))); const c = e < 0.05 ? white : col; return [c.r, c.g, c.b]; };
    const g = this.skinPart(test, 0.15, 0.75, colorAt, 12); if (g) this.put(g, this.mats.cast);
    return { reduce: true };
  }
  brace(id, p) {
    const yJ = p.y, bands = [[8.5, 11.2], [14.5, 17.2], [-11.2, -8.5], [-17.2, -14.5]];
    for (const [a, b] of bands) { const g = this.skinPart({ inside: (q) => q.y >= yJ + a && q.y <= yJ + b, clamp: (q) => V(q.x, clamp(q.y, yJ + a, yJ + b), q.z) }, 0.35, 0.75); if (g) this.put(g, this.mats.strap); }
    for (const [a, b] of [[8, 17.8], [-17.8, -8]]) { // rigid shells at the back of the thigh and calf
      const skin = this.mesh('skin'); if (!skin) break;
      const g = this.skinPart({ inside: (q) => q.y >= yJ + a && q.y <= yJ + b, clamp: (q) => V(q.x, clamp(q.y, yJ + a, yJ + b), q.z), drop: (q) => q.z > this.skinCentre(q.y)[1] + 0.5 }, 0.2, 0.6); if (g) this.put(g, this.mats.shell); }
    // side bars and hinges
    const skin = this.mesh('skin'); if (!skin) return null;
    for (const s of [-1, 1]) {
      const ends = [yJ - 18, yJ - 1.6, yJ + 1.6, yJ + 18].map((y) => { const [xm, zc] = this.skinSide(y, s); return V(xm + s * 0.8, y, zc); });
      const [xh] = this.skinSide(yJ, s), hx = s > 0 ? Math.max(ends[1].x, ends[2].x, xh + s * 0.8) : Math.min(ends[1].x, ends[2].x, xh + s * 0.8);
      ends[1].x = ends[2].x = hx; ends[0].x = s > 0 ? Math.max(ends[0].x, hx - 1.2) : Math.min(ends[0].x, hx + 1.2); ends[3].x = s > 0 ? Math.max(ends[3].x, hx - 1.2) : Math.min(ends[3].x, hx + 1.2);
      for (const [a, b] of [[ends[0], ends[1]], [ends[2], ends[3]]]) { const d = b.clone().sub(a), L = d.length(); const bar = new THREE.BoxGeometry(0.35, L, 2.0);
        bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); bar.translate(...a.clone().add(b).multiplyScalar(0.5).toArray()); this.put(bar, this.mats.alu); }
      const [, zc] = this.skinSide(yJ, s); const hc = V(hx + s * 0.25, yJ, zc);
      this.put(disc(hc, V(s, 0, 0), 2.4, 0.9, 32), this.mats.hinge); this.put(disc(hc.clone().add(V(s * 0.5, 0, 0)), V(s, 0, 0), 1.5, 0.15, 32), this.mats.alu);
    }
    return null;
  }
  skinCentre(y) { const g = this.mesh('skin').geometry; const s = g.userData.slices?.get(Math.round(y)); return s ? [s[0] / s[2], s[1] / s[2]] : [0, 0]; }
  skinSide(y, s) { const g = this.mesh('skin').geometry, P = g.attributes.position.array; let xm = s > 0 ? -Infinity : Infinity, z = 0, m = 0;
    for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1] - y) < 0.6) { xm = s > 0 ? Math.max(xm, P[i]) : Math.min(xm, P[i]); z += P[i + 2]; m++; } return [isFinite(xm) ? xm : 0, m ? z / m : 0]; }

  // ---- ACL reconstruction: one graft through bone tunnels, button on the femur, screw in the tibial tunnel ----
  graft(id, ringAt) {
    const lig = this.mesh(id), g = lig.geometry, U = g.attributes.uv.array; let u0 = Infinity, u1 = -Infinity;
    for (let i = 0; i < U.length; i += 2) { u0 = Math.min(u0, U[i]); u1 = Math.max(u1, U[i]); }
    let A = ringAt(g, u0 + 0.04 * (u1 - u0)).center.clone(), B = ringAt(g, u1 - 0.04 * (u1 - u0)).center.clone();
    if (A.y < B.y) [A, B] = [B, A]; // A femoral (upper), B tibial
    const dir = B.clone().sub(A).normalize(), r = 0.42;
    const fem = this.mesh('femur'), tib = this.mesh('tibia');
    // tunnels: tibial from the footprint down, forward and inward to the front-inner shin; femoral out to the outer side of the thigh bone
    const lat = LIMB === 'leg' ? V(-1, 0, 0) : V(1, 0, 0);
    const dT = V(0, -0.72, 0.5).addScaledVector(lat, -0.42).normalize(), dF = V(0, 0.42, 0.12).addScaledVector(lat, 0.9).normalize();
    const fx = fem ? farSide(fem, A, dF, 5) : null, tx = tib ? farSide(tib, B, dT, 7) : null;
    const fTun = A.clone().addScaledVector(dF, fx ?? 3), tTun = B.clone().addScaledVector(dT, tx ?? 4);
    this.put(cyl(fTun, A, r + 0.08, r + 0.08, 16), this.mats.tunnel); this.put(cyl(B, tTun, r + 0.08, r + 0.08, 16), this.mats.tunnel);
    const gA = A.clone().addScaledVector(dF, Math.min(2.2, (fx ?? 3) * 0.6)), gB = B.clone().addScaledVector(dT, Math.min(2.8, (tx ?? 4) * 0.55));
    const gg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([gA, A.clone().lerp(gA, 0.25), A, A.clone().lerp(B, 0.5), B, B.clone().lerp(gB, 0.25), gB], false, 'centripetal'), 40, r, 16, false); this.put(gg, this.mats.graft);
    // femoral cortical button with a suture loop
    if (fx) { this.put(cyl(gA, fTun, 0.05, 0.05, 6), this.mats.suture); const along = V(0, 1, 0).addScaledVector(dF, -dF.y).normalize();
      const btn = new THREE.BoxGeometry(1.2, 0.4, 0.15); btn.applyMatrix4(new THREE.Matrix4().makeBasis(along, dF.clone().cross(along), dF)); btn.translate(...fTun.clone().addScaledVector(dF, 0.08).toArray()); this.put(btn, this.mats.ti); }
    // tibial interference screw, buried flush in the tunnel opening
    if (tx) this.screw(tTun.clone().addScaledVector(dT, -0.15), dT.clone().negate(), 2.2, 0.38, { kind: 'none', mat: this.mats.peek });
    void dir;
  }
}
