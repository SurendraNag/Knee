// Kneecap Movement page (knee-move.html): the right knee bends from straight to 120 degrees. The thigh bone stays still;
// the shin bone, fibula and menisci turn about the centre of the back of the thigh bone's knuckles (condyles); the
// kneecap turns by about two thirds of the knee's bend and is pushed onto the cartilage of the thigh bone's groove
// (trochlea), so it slides down the groove the way it does in a real knee. A weak inner thigh muscle (vastus medialis
// obliquus, VMO) lets the kneecap drift toward the outside and tilt, most near straight where the groove holds it
// least. Red shows where the cartilage behind the kneecap is close enough to the groove to press on it; the small view
// shows the back of the kneecap and, in yellow, the areas that take the most pressure over a whole bend.
// Data: public/knee-move/ (a subset of public/anatomy/, see scripts/build-knee-move.mjs). Frame: cm, right leg,
// +X toward the inside of the knee, +Y up, +Z front. Simplified for illustration; flagged for doctor review.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { makeMaterials } from './materials.js';
import { APP_VERSION } from './version.js';
import { initEmbed } from './embed.js';
import { lockPageZoom } from './touch.js';
import { mountChat } from './chat.js';
lockPageZoom();
import './style.css';
import './spine-move.css';
import './knee-move.css';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const D = Math.PI / 180;
$('#version').textContent = `v${APP_VERSION}`;

// ---------- the model's numbers (simplified, for doctor review) ----------
const PATELLA_SHARE = 0.68;      // the kneecap turns by about two thirds of the knee's bend
const SHIFT_MAX = 0.55;          // cm the kneecap drifts toward the outside with a very weak VMO, near straight
const TILT_MAX = 11 * D;         // and how far it tilts (outer edge down onto the outer side of the groove)
const ENGAGE = [25, 75];
const INWARD = 0.7;              // a weak outer muscle lets the kneecap drift inward less far: the groove's outer wall is higher         // degrees of bend over which the groove takes hold and halves the drift
const GAP = 0.03;                // cm left between the two cartilages at the closest point
const PRESS = 0.16;
const WEAR_BENDS = 700;           // with a weak (not very weak) VMO, this many bends wear the hardest-pressed spot fully (illustrative)              // cm: cartilage this close to the groove counts as pressing
// a fade at the cut ends of the thigh and the shin
const fade = (y) => (1 - ss(18, 24, y)) * (1 - ss(14, 19, -y));

// ---------- renderer / scene ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32;
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 600);
camera.layers.enable(1);
const rig = new THREE.Group(); camera.add(rig); scene.add(camera);
const key = new THREE.DirectionalLight(0xfff1e0, 2.0); key.position.set(-12, 14, 10); rig.add(key); rig.add(key.target);
const fill = new THREE.DirectionalLight(0xdbe8ff, 0.5); fill.position.set(14, 2, 8); rig.add(fill); rig.add(fill.target);
const rimL = new THREE.DirectionalLight(0xcfe0ff, 1.5); rimL.position.set(4, 10, -16); rig.add(rimL); rig.add(rimL.target);
for (const l of [key, fill, rimL]) l.target.position.set(0, 0, -60);
scene.add(new THREE.HemisphereLight(0x9fb4cc, 0x2a2018, 0.25));
// the small view of the back of the kneecap: its own camera and a light that travels with it
const insetCam = new THREE.PerspectiveCamera(30, 1, 0.5, 100); insetCam.layers.set(1); scene.add(insetCam);
const insetLight = new THREE.DirectionalLight(0xffffff, 0.0); insetCam.add(insetLight); insetLight.position.set(0, 2, 0); insetLight.target.position.set(0, 0, -10); insetCam.add(insetLight.target);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 6; controls.maxDistance = 200;
controls.screenSpacePanning = true; controls.zoomToCursor = true;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

// ---------- state ----------
const state = { bend: 30, w: 0, level: 0.6, rub: true, play: false, playT0: 0, muscles: true, arrows: true, glass: false, labels: true, view: 'front', tab: 'move' };
const meshes = {}, rest = {};

// ---------- load (same format as the other pages, see loadAnatomy in src/main.js) ----------
async function load() {
  const base = import.meta.env.BASE_URL;
  const [man, data] = await Promise.all([fetch(`${base}knee-move/manifest.json`).then((r) => r.json()), fetch(`${base}knee-move/anatomy.dat`).then((r) => r.arrayBuffer())]);
  let bin = data; const u8 = new Uint8Array(data, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) bin = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const unplanar = (off, n, T) => { const w = T.BYTES_PER_ELEMENT, src = new Uint8Array(bin, off, n * w), out = new T(n), dst = new Uint8Array(out.buffer); for (let b = 0; b < w; b++) { const o = b * n; for (let i = 0; i < n; i++) dst[i * w + b] = src[o + i]; } return out; };
  const out = {};
  for (const m of man.meshes) {
    const n = m.count;
    const q = unplanar(m.pos, n * 3, Uint16Array); for (let i = 3; i < q.length; i++) q[i] += q[i - 3];
    const qn = new Int8Array(bin, m.nrm, n * 3), ao = new Uint8Array(bin, m.ao, n);
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) { pos[i * 3 + a] = m.min[a] + (q[i * 3 + a] / 65535) * (m.max[a] - m.min[a]); nrm[i * 3 + a] = qn[i * 3 + a] / 127; }
      const f = fade(pos[i * 3 + 1]); const o = (ao[i] / 255) * (0.15 + 0.85 * f);
      col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = o; col[i * 4 + 3] = ss(0, 0.45, f);
    }
    let uv = null;
    if (m.uv !== undefined) { const uq = unplanar(m.uv, n * 2, Uint16Array); uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) { const a = i & 1; uv[i] = m.uvMin[a] + (uq[i] / 65535) * (m.uvMax[a] - m.uvMin[a]); } }
    const zz = unplanar(m.idx, m.icount, Uint32Array), idx = new Uint32Array(m.icount); let p = 0;
    for (let k = 0; k < m.icount; k++) { const z = zz[k]; p += (z >>> 1) ^ -(z & 1); idx[k] = p; }
    out[m.id] = { pos, nrm, col, uv, idx };
  }
  return out;
}
function geom({ pos, nrm, col, uv, idx }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(col.slice(), 4));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(pos.length / 3 < 65536 ? Uint16Array.from(idx) : idx, 1));
  g.computeBoundingSphere(); g.computeBoundsTree();
  return g;
}

// ---------- build ----------
const KIND = {
  femur: 'bone', patella: 'bone', tibia: 'bone', fibula: 'bone',
  femoral_cartilage: 'cartilage', patellar_cartilage: 'cartilage', tibial_cartilage: 'cartilage',
  medial_meniscus: 'meniscus', lateral_meniscus: 'meniscus', mcl: 'ligament', lcl: 'ligament',
  patellar_tendon: 'tendon', quad_tendon: 'tendon',
  vastus_medialis: 'muscle', vastus_lateralis: 'muscle', vastus_intermedius: 'muscle', rectus_femoris: 'muscle',
};
const SHIN = ['tibia', 'fibula', 'tibial_cartilage', 'medial_meniscus', 'lateral_meniscus'];
const CAP = ['patella', 'patellar_cartilage'];
const MUSCLES = ['vastus_medialis', 'vastus_lateralis', 'vastus_intermedius', 'rectus_femoris'];
// parts that stretch between two bones: per vertex, how much follows the kneecap (k) or the shin (t); the rest stays with the thigh
const BLEND = {
  patellar_tendon: (y) => ({ k: ss(-4.6, -0.8, y), t: 1 - ss(-4.6, -0.8, y) }),
  quad_tendon: (y) => ({ k: 1 - ss(2.8, 6.8, y), t: 0 }),
  mcl: (y) => ({ k: 0, t: 1 - ss(-1.6, 0.9, y) }),
  lcl: (y) => ({ k: 0, t: 1 - ss(-1.4, 0.9, y) }),
  vastus_medialis: (y) => ({ k: 1 - ss(0.5, 7, y), t: 0 }),
  vastus_lateralis: (y) => ({ k: 1 - ss(0.5, 7, y), t: 0 }),
  vastus_intermedius: (y) => ({ k: 1 - ss(1.5, 7, y), t: 0 }),
  rectus_femoris: (y) => ({ k: 1 - ss(1.5, 7, y), t: 0 }),
};
const mats = makeMaterials();
let K = new THREE.Vector3(), capC0 = new THREE.Vector3(), capSamples = [], fastSamples = [], femAxis = [];
function build(data) {
  for (const [id, kind] of Object.entries(KIND)) {
    if (!data[id]) continue;
    const mat = mats[kind]();
    const mesh = new THREE.Mesh(geom(data[id]), mat); mesh.name = id; mesh.userData = { id, kind };
    if (SHIN.includes(id) || CAP.includes(id)) mesh.matrixAutoUpdate = false;
    if (CAP.includes(id)) mesh.layers.set(1); // drawn in both views
    meshes[id] = mesh; rest[id] = data[id]; scene.add(mesh);
  }
  // the cartilage colours are drawn on top of the baked shading; lift the deep shading where the two cartilages meet
  for (const id of ['patellar_cartilage', 'femoral_cartilage']) { const c = rest[id].col.slice(); for (let i = 0; i < c.length; i += 4) { const a = 0.6 + 0.4 * c[i]; c[i] = c[i + 1] = c[i + 2] = a; } meshes[id].userData.col0 = c; }
  for (const id of ['femoral_cartilage', 'patellar_cartilage', 'tibial_cartilage']) meshes[id].renderOrder = 1;
  // the knee's turning point: centre of a circle fitted to the back of the condyles (side view)
  K = fitCondyles(rest.femoral_cartilage.pos);
  // the kneecap: its centre and a spread of points on its cartilage for the contact search
  const P = rest.patellar_cartilage.pos; const c = new THREE.Vector3(); const n = P.length / 3;
  for (let i = 0; i < n; i++) c.add(new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
  capC0.copy(c.divideScalar(n));
  for (let i = 0; i < n; i += 11) capSamples.push(new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
  fastSamples = capSamples.filter((_, i) => i % 3 === 0);
  // the centre line of the thigh bone (slices), which the weak muscle shrinks toward
  const F = rest.femur.pos;
  for (let y = -1; y <= 26; y += 1) { let sx = 0, sz = 0, m = 0; for (let i = 0; i < F.length; i += 3) if (Math.abs(F[i + 1] - y) < 0.5) { sx += F[i]; sz += F[i + 2]; m++; } femAxis.push(m ? [sx / m, sz / m] : femAxis[femAxis.length - 1] || [0, 0]); }
  buildArrows();
  // the rubbing, seen through the kneecap (main view only): the cartilage again, drawn on top with added light
  const cg = meshes.patellar_cartilage.geometry, gg = new THREE.BufferGeometry();
  gg.setAttribute('position', cg.attributes.position); gg.setIndex(cg.index); gg.setAttribute('color', glowCol = new THREE.BufferAttribute(new Float32Array(cg.attributes.position.count * 4), 4));
  // ordinary blending with a per-point opacity: added light washed out over the pale bone
  glow = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  glow.matrixAutoUpdate = false; glow.renderOrder = 10; scene.add(glow);
  resetWear();
}
let glow = null, glowCol = null;
function fitCondyles(P) {
  // farthest point in each direction (behind and below) from a rough centre, then a least-squares circle in (z, y)
  const c0 = [-0.6, 1.4], bins = new Map();
  for (let i = 0; i < P.length; i += 3) {
    const z = P[i + 2], y = P[i + 1]; const a = Math.atan2(y - c0[1], z - c0[0]);
    if (!(a <= -90 * D || a >= 170 * D)) continue; // the back-and-bottom arc only: straight down (-90) round to straight back (180)
    const r = Math.hypot(z - c0[0], y - c0[1]); const b = Math.round(a / (4 * D));
    if (!bins.has(b) || bins.get(b)[2] < r) bins.set(b, [z, y, r]);
  }
  const pts = [...bins.values()];
  let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxxx = 0, Syyy = 0, Sxyy = 0, Sxxy = 0; const m = pts.length;
  for (const [x, y] of pts) { Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxxx += x * x * x; Syyy += y * y * y; Sxyy += x * y * y; Sxxy += x * x * y; }
  const A = m * Sxx - Sx * Sx, B = m * Sxy - Sx * Sy, C = m * Syy - Sy * Sy, Dd = 0.5 * (m * Sxyy - Sx * Syy + m * Sxxx - Sx * Sxx), E = 0.5 * (m * Sxxy - Sy * Sxx + m * Syyy - Sy * Syy);
  const den = A * C - B * B;
  let zc = (Dd * C - B * E) / den, yc = (A * E - B * Dd) / den;
  if (!isFinite(zc) || !isFinite(yc) || m < 6) { zc = -0.8; yc = 1.6; }
  return new THREE.Vector3(0, yc, zc);
}

// ---------- pose: shin, kneecap ----------
const Mshin = new THREE.Matrix4(), Mcap = new THREE.Matrix4();
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const aboutK = (ang, out = new THREE.Matrix4()) => out.makeTranslation(K.x, K.y, K.z).multiply(_m.makeRotationAxis(X, ang)).multiply(new THREE.Matrix4().makeTranslation(-K.x, -K.y, -K.z));
function drift(bend, w) { const e = 1 - 0.5 * ss(ENGAGE[0], ENGAGE[1], bend), k = w < 0 ? INWARD : 1; return { s: SHIFT_MAX * w * e * k, t: TILT_MAX * w * e * k }; }
// the kneecap's pose for a bend, a muscle weakness w (+ inner VMO weak: drifts out; - outer muscle weak: drifts in) and a push d (cm) along the line from the turning point; seat = how the
// groove itself turns (b, radians, about the knee's axis) and centres (s, cm toward the inside) the kneecap at this bend
function capMatrix(bend, w, d, out = new THREE.Matrix4(), seat = { b: 0, s: 0 }) {
  aboutK(bend * PATELLA_SHARE * D + seat.b, out);
  const c = capC0.clone().applyMatrix4(out); const u = new THREE.Vector3(0, 1, 0).transformDirection(out);
  const { s, t } = drift(bend, w);
  // tilt about its own long axis (outer edge back onto the groove), then drift outward (-X)
  const T = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationAxis(u, -t)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  out.premultiply(T);
  const r = new THREE.Vector3(0, c.y - K.y, c.z - K.z).normalize();
  out.premultiply(new THREE.Matrix4().makeTranslation(seat.s - s, -r.y * d, -r.z * d));
  return out;
}
// signed distance from a point to the groove's cartilage (negative inside)
const femCart = () => meshes.femoral_cartilage.geometry;
const _tri = new THREE.Triangle(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
function sdist(p) {
  const g = femCart(), r = g.boundsTree.closestPointToPoint(p); const I = g.index.array, P = g.attributes.position;
  _a.fromBufferAttribute(P, I[r.faceIndex * 3]); _b.fromBufferAttribute(P, I[r.faceIndex * 3 + 1]); _c.fromBufferAttribute(P, I[r.faceIndex * 3 + 2]);
  _tri.set(_a, _b, _c).getNormal(_n);
  return _q.copy(p).sub(r.point).dot(_n) >= 0 ? r.distance : -r.distance;
}
function minGap(M, S = capSamples) { let m = Infinity; for (const p of S) { const d = sdist(_w.copy(p).applyMatrix4(M)); if (d < m) m = d; } return m; }
// how far in (d) the kneecap goes before its cartilage touches the groove
function pushIn(bend, w, seat, S, guess = 0) {
  const M = new THREE.Matrix4(), touch = (d) => minGap(capMatrix(bend, w, d, M, seat), S) < GAP;
  let lo = guess - 0.4, k = 0;
  while (touch(lo) && k++ < 20) lo -= 0.3; // start clear of the groove
  let hi = lo + 0.1; k = 0;
  while (!touch(hi) && k++ < 40) { lo = hi; hi += 0.1; }
  for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2; if (touch(mid)) hi = mid; else lo = mid; }
  return lo;
}
// where the kneecap sits at a bend with balanced muscles: pushed in along the line from the turning point until it touches
const seats = new Map();
function seatFor(bend) {
  const key = Math.round(bend); if (seats.has(key)) return seats.get(key);
  const prev = seats.get(key - 1) || seats.get(key + 1), seat = { b: 0, s: 0 };
  seat.d = pushIn(bend, 0, seat, capSamples, prev ? prev.d : 0); seats.set(key, seat); return seat;
}
const solved = new Map(); // "bend|w" -> d
function solve(bend, w) {
  const key = `${Math.round(bend)}|${Math.round(w * 20)}`; if (solved.has(key)) return solved.get(key);
  const seat = seatFor(bend), d = pushIn(bend, w, seat, capSamples, seat.d);
  solved.set(key, d); return d;
}
// ---------- pressure on the cartilage behind the kneecap ----------
// The scanned and modelled surfaces are not exact enough to read pressure from where they touch, so the pressure is
// drawn from the textbook pattern (for doctor review): no contact when straight; from about 10 degrees a band across
// both facets that moves from the lower part of the kneecap (20 degrees) to the upper part (90 degrees); the outer
// facet takes a little more than the inner one. A weak VMO moves the band onto the outer facet and narrows it, so the
// same load presses on a smaller area.
let FACET = null; // per vertex: height (0 bottom, 1 top), across (-1 outer edge, 0 central ridge, +1 inner edge), on the back
function facets() {
  const P = rest.patellar_cartilage.pos, N = rest.patellar_cartilage.nrm, n = P.length / 3;
  let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < n; i++) { y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); }
  // the central ridge: the backmost point of each slice
  const bins = 12, ridge = new Array(bins).fill(null);
  for (let i = 0; i < n; i++) { const k = Math.min(bins - 1, Math.floor(((P[i * 3 + 1] - y0) / (y1 - y0)) * bins)); if (!ridge[k] || P[i * 3 + 2] < ridge[k][1]) ridge[k] = [P[i * 3], P[i * 3 + 2]]; }
  let x0 = Infinity, x1 = -Infinity; for (let i = 0; i < n; i++) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); }
  const out = { h: new Float32Array(n), u: new Float32Array(n), back: new Float32Array(n) };
  for (let i = 0; i < n; i++) {
    const h = (P[i * 3 + 1] - y0) / (y1 - y0), k = Math.min(bins - 1, Math.floor(h * bins)), r = (ridge[k] || [0.5 * (x0 + x1)])[0];
    out.h[i] = h; out.u[i] = P[i * 3] < r ? -(r - P[i * 3]) / (r - x0) : (P[i * 3] - r) / (x1 - r);
    out.back[i] = ss(0.0, -0.35, N[i * 3 + 2]); // faces the groove
  }
  return out;
}
const contactCache = new Map(); // key -> { cap: Float32Array (0..1.4), area, out, inn }
function contactFor(bend, w) {
  const key = `${Math.round(bend)}|${Math.round(w * 20)}`; if (contactCache.has(key)) return contactCache.get(key);
  if (!FACET) FACET = facets();
  const { h, u, back } = FACET, n = h.length, I = new Float32Array(n);
  const on = ss(6, 20, bend), yc = 0.22 + 0.56 * ss(15, 95, bend), hw = 0.2;
  const e = 1 - 0.5 * ss(ENGAGE[0], ENGAGE[1], bend), u0 = -0.46 * w * e * (w < 0 ? INWARD : 1), wu = 0.95 * (1 - 0.42 * Math.abs(w) * e * (w < 0 ? INWARD : 1));
  let area = 0, out = 0, inn = 0;
  for (let i = 0; i < n; i++) {
    const by = 1 - ss(hw * 0.55, hw, Math.abs(h[i] - yc)), bx = 1 - ss(wu * 0.6, wu, Math.abs(u[i] - u0));
    // a tilted kneecap rides on the edge of the facet it tilts onto: the load gathers there
    const edge = 1 + 0.7 * Math.abs(w) * e * ss(0.25, 0.85, w > 0 ? -u[i] : u[i]);
    const v = on * by * bx * back[i] * (u[i] < 0 ? 1 : 0.8) * (w ? edge : 1);
    area += v; if (u[i] < 0) out += v; else inn += v; I[i] = v;
  }
  // the same load on less area: higher pressure
  const ref = contactCache.get(`${Math.round(bend)}|0`)?.area || area, boost = area > 0.5 ? clamp(ref / area, 1, 2.2) : 1;
  for (let i = 0; i < n; i++) I[i] *= boost;
  const r = { cap: I, area, out: out * boost, inn: inn * boost }; contactCache.set(key, r); return r;
}
// over a whole bend (0 to 100 degrees, both ways): pressure counted more where it is higher (rubbing wears faster there)
const wearCache = new Map();
// cartilage takes normal pressure without harm; only pressure above that (squared) wears it
const over = (p) => { const x = p - 1; return x > 0 ? x * x : 0; };
function wearFor(w) {
  const key = Math.round(w * 20); if (wearCache.has(key)) return wearCache.get(key);
  contactFor(50, 0); // reference areas first
  for (let a = 0; a <= 100; a += 5) contactFor(a, 0);
  const n = rest.patellar_cartilage.pos.length / 3, acc = new Float32Array(n);
  for (let a = 0; a <= 100; a += 5) { const c = contactFor(a, w); for (let j = 0; j < n; j++) acc[j] += over(c.cap[j]); }
  wearCache.set(key, acc); return acc;
}
// work out the kneecap's place for every bend ahead of time, a little at a time, so playing runs smoothly
let warmQ = [];
function startWear(w) {
  const ws = [...new Set([w, 0])];
  warmQ = ws.flatMap((x) => Array.from({ length: 121 }, (_, a) => [a, x])).filter(([a, x]) => !solved.has(`${a}|${Math.round(x * 20)}`));
  const step = () => { const t0 = performance.now(); while (warmQ.length && performance.now() - t0 < 25) { const [a, x] = warmQ.shift(); solve(a, x); } if (warmQ.length) setTimeout(step, 16); };
  setTimeout(step, 50);
}
// Wear builds up bend by bend while playing (or "skip ahead"): each bend adds the squared pressure at each point, so a
// small, hard-pressed patch wears much faster than pressure spread over a wide area.
let wearAcc = null, bends = 0, WEAR_FULL = 1, lastBend = null, wentDeep = false;
function resetWear() { wearAcc = new Float32Array(rest.patellar_cartilage.pos.length / 3); bends = 0; lastBend = null; wentDeep = false; }
function addWear(scale, c) { for (let j = 0; j < wearAcc.length; j++) wearAcc[j] += c[j] * scale; }
function wearTick() { // while playing: add the wear for the degrees moved since the last frame
  if (lastBend !== null) { const dd = Math.abs(state.bend - lastBend); const c = contactFor(state.bend, state.w).cap; const n = wearAcc.length; for (let j = 0; j < n; j++) wearAcc[j] += over(c[j]) * dd / 10; }
  if (state.bend > 60) wentDeep = true; if (wentDeep && state.bend < 5) { bends++; wentDeep = false; }
  lastBend = state.bend;
}
function skipAhead(n) { addWear(n, wearFor(state.w)); bends += n; pose(); toast(`${n} more bends added`); }
const wearLevel = (i) => Math.sqrt(clamp(wearAcc[i] / WEAR_FULL, 0, 1)); // square root: early softening shows clearly
function paint() {
  const c = contactFor(state.bend, state.w);
  const m = meshes.patellar_cartilage, col = m.geometry.attributes.color, c0 = m.userData.col0, n = col.count;
  for (let i = 0; i < n; i++) {
    const v = clamp(c.cap[i], 0, 1.6), y = wearLevel(i), a = c0[i * 4];
    // multiply the bluish cartilage toward yellow-brown (worn so far: softened, then roughened), then toward red (pressing now; darker = harder)
    const yy = Math.min(1, y * 1.3); let r = 1 + 1.5 * yy, g = 1 + 0.25 * yy - 0.6 * yy * yy, b = 1 - 0.8 * yy;
    const k = Math.min(1, v), dk = Math.max(0, v - 1) / 0.6;
    r = r + (2.6 - r) * k; g = g + (0.45 - g) * k; b = b + (0.32 - b) * k;
    r *= 1 - 0.35 * dk; g *= 1 - 0.5 * dk; b *= 1 - 0.5 * dk;
    col.setXYZW(i, a * r, a * g, a * b, c0[i * 4 + 3]);
    // the glow seen through the kneecap in the main view: red where it presses now, amber where it is worn
    const k2 = Math.min(1, v * 1.4), yw = Math.min(1, y * 1.3), wa = yw * (1 - k2);
    glowCol.setXYZW(i, k2 * 0.95 + wa * 0.9, k2 * 0.08 + wa * 0.55, k2 * 0.06 + wa * 0.05, Math.min(0.9, 0.9 * k2 + 0.8 * wa));
  }
  col.needsUpdate = true; glowCol.needsUpdate = true;
  // the groove: points close to a pressing part of the kneecap's cartilage take its colour (every few frames while playing)
  if (state.play && (paint.n = (paint.n || 0) + 1) % 4) return;
  const f = meshes.femoral_cartilage, fc = f.geometry.attributes.color, f0 = f.userData.col0, FP = rest.femoral_cartilage.pos;
  const cap = capC0.clone().applyMatrix4(Mcap), capG = meshes.patellar_cartilage.geometry, CI = capG.index.array;
  const inv = new THREE.Matrix4().copy(Mcap).invert();
  for (let i = 0; i < fc.count; i++) {
    _w.set(FP[i * 3], FP[i * 3 + 1], FP[i * 3 + 2]); let v = 0;
    if (_w.distanceToSquared(cap) < 10) { const r = capG.boundsTree.closestPointToPoint(_v.copy(_w).applyMatrix4(inv)); if (r.distance < 0.6) v = Math.min(1, c.cap[CI[r.faceIndex * 3]]) * (1 - ss(0.25, 0.6, r.distance)); }
    const a = f0[i * 4]; fc.setXYZW(i, a * (1 + 1.6 * v), a * (1 - 0.55 * v), a * (1 - 0.68 * v), f0[i * 4 + 3]);
  }
  fc.needsUpdate = true;
}

// ---------- muscles: weak VMO (paler, thinner) and the pull arrows ----------
function shapeMuscles() {
  for (const id of MUSCLES) {
    const g = meshes[id].geometry, P = g.attributes.position, N = g.attributes.normal, R = rest[id].pos, RN = rest[id].nrm, bl = BLEND[id];
    const thin = id === 'vastus_medialis' ? 0.32 * Math.max(state.w, 0) : id === 'vastus_lateralis' ? 0.28 * Math.max(-state.w, 0) : 0;
    for (let i = 0; i < P.count; i++) {
      _v.set(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]);
      if (thin) { const ax = femAxis[clamp(Math.round(_v.y + 1), 0, femAxis.length - 1)]; const k = thin * (1 - ss(14, 24, _v.y)); _v.x = ax[0] + (_v.x - ax[0]) * (1 - k); _v.z = ax[1] + (_v.z - ax[1]) * (1 - k * 0.7); }
      const b = bl(_v.y); _q.copy(_v).applyMatrix4(Mcap); _v.lerp(_q, b.k);
      P.setXYZ(i, _v.x, _v.y, _v.z);
      _n.set(RN[i * 3], RN[i * 3 + 1], RN[i * 3 + 2]); if (b.k > 0.01) { _q.copy(_n).transformDirection(Mcap); _n.lerp(_q, b.k).normalize(); } N.setXYZ(i, _n.x, _n.y, _n.z);
    }
    P.needsUpdate = true; N.needsUpdate = true; g.computeBoundingSphere();
  }
  for (const [id, w] of [['vastus_medialis', Math.max(state.w, 0)], ['vastus_lateralis', Math.max(-state.w, 0)]]) { const m = meshes[id].material; m.emissive.setRGB(0.32 * w, 0.27 * w, 0.25 * w); m.color.setRGB(1 - 0.25 * w, 1 - 0.3 * w, 1 - 0.3 * w); }
}
function skinTendons() {
  for (const id of ['patellar_tendon', 'quad_tendon', 'mcl', 'lcl']) {
    const g = meshes[id].geometry, P = g.attributes.position, N = g.attributes.normal, R = rest[id].pos, RN = rest[id].nrm, bl = BLEND[id];
    for (let i = 0; i < P.count; i++) {
      _v.set(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]); const b = bl(_v.y);
      const p0 = _v.clone(); _v.multiplyScalar(1 - b.k - b.t);
      if (b.k) _v.addScaledVector(_q.copy(p0).applyMatrix4(Mcap), b.k);
      if (b.t) _v.addScaledVector(_q.copy(p0).applyMatrix4(Mshin), b.t);
      P.setXYZ(i, _v.x, _v.y, _v.z);
      _n.set(RN[i * 3], RN[i * 3 + 1], RN[i * 3 + 2]); const m = b.k > b.t ? Mcap : Mshin; const k = Math.max(b.k, b.t); if (k > 0.01) { _q.copy(_n).transformDirection(m); _n.lerp(_q, k).normalize(); } N.setXYZ(i, _n.x, _n.y, _n.z);
    }
    P.needsUpdate = true; N.needsUpdate = true; g.computeBoundingSphere();
  }
}
const arrows = {};
function makeArrow(color) {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: 0.35, depthTest: false, transparent: true, opacity: 0.95 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 12), mat), head = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.9, 16), mat);
  shaft.renderOrder = head.renderOrder = 5; g.add(shaft, head); g.userData = { shaft, head, mat }; scene.add(g); return g;
}
function setArrow(a, from, dir, len) {
  const { shaft, head } = a.userData; const L = Math.max(0.3, len - 0.9);
  a.position.copy(from); a.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  shaft.scale.set(1, L, 1); shaft.position.set(0, L / 2, 0); head.position.set(0, L + 0.45, 0);
}
function buildArrows() { arrows.vmo = makeArrow(0x5fd08a); arrows.vl = makeArrow(0x5fa8ff); arrows.net = makeArrow(0xffd166); }
// pull directions (world, thigh still): VMO pulls up and inward at about 50 degrees, the outer muscles up and a little outward
const DIR_VMO = new THREE.Vector3(Math.sin(50 * D), Math.cos(50 * D), 0.05), DIR_VL = new THREE.Vector3(-Math.sin(18 * D), Math.cos(18 * D), 0.05), DIR_C = new THREE.Vector3(-0.08, 1, 0.12).normalize();
function placeArrows() {
  for (const a of Object.values(arrows)) a.visible = state.arrows && state.view !== 'groove';
  if (!state.arrows) return;
  meshes.patella.geometry.computeBoundingBox(); const b = meshes.patella.geometry.boundingBox;
  const top = (fx) => new THREE.Vector3(THREE.MathUtils.lerp(b.min.x, b.max.x, fx), b.max.y - 0.3, b.max.z + 0.4).applyMatrix4(Mcap);
  const vmo = 1 - 0.75 * Math.max(state.w, 0), vl = 1 - 0.75 * Math.max(-state.w, 0);
  setArrow(arrows.vmo, top(0.85), DIR_VMO, 1.0 + 4.2 * vmo);
  setArrow(arrows.vl, top(0.15), DIR_VL, 1.0 + 4.2 * vl);
  const net = DIR_VMO.clone().multiplyScalar(vmo).add(DIR_VL.clone().multiplyScalar(vl)).add(DIR_C.clone().multiplyScalar(1.4));
  setArrow(arrows.net, top(0.5).add(new THREE.Vector3(0, 0.4, 0.5)), net, 5.5);
  arrows.vmo.userData.mat.opacity = 0.45 + 0.5 * vmo; arrows.vl.userData.mat.opacity = 0.45 + 0.5 * vl;
}

function pose() {
  aboutK(state.bend * D, Mshin);
  capMatrix(state.bend, state.w, solve(state.bend, state.w), Mcap, seatFor(state.bend));
  for (const id of SHIN) { meshes[id].matrix.copy(Mshin); meshes[id].matrixWorldNeedsUpdate = true; }
  for (const id of CAP) { meshes[id].matrix.copy(Mcap); meshes[id].matrixWorldNeedsUpdate = true; }
  glow.matrix.copy(Mcap); glow.matrixWorldNeedsUpdate = true; glow.visible = state.rub;
  skinTendons(); shapeMuscles(); paint(); placeArrows(); status();
  if (state.view === 'groove') { cutFemur(); if (!fly) aimGroove(false); }
  schedule();
}

// ---------- words ----------
function status() {
  const c = contactFor(state.bend, state.w), ref = contactFor(state.bend, 0);
  const tot = c.out + c.inn || 1, po = Math.round((c.out / tot) * 100);
  const ratio = ref.area > 1 && c.area > 1 ? ref.area / c.area : 1;
  const bend = Math.round(state.bend);
  const lvl = Math.abs(state.w) > 0.8 ? 'Very weak' : 'Weak';
  let t;
  if (Math.abs(state.w) < 0.05) t = `<b>Muscles balanced.</b> The inner and outer thigh muscles pull evenly, so the kneecap runs in the middle of its groove and the pressure is shared by the inner and outer sides of its cartilage.`;
  else if (state.w > 0) t = `<b>${lvl} inner thigh muscle (VMO).</b> The stronger outer thigh muscles pull the kneecap toward the outside of the knee: it drifts and tilts, so its outer side presses harder on the outer edge of the groove.`;
  else t = `<b>${lvl} outer thigh muscle (vastus lateralis).</b> Now the inner muscle (VMO) pulls harder, so the kneecap drifts and tilts toward the inside and presses harder on the inner side of the groove. This is much less common than drifting outward: the groove's outer wall is higher and the thigh muscles' overall pull already leans outward, so inward drift is seen mostly after an operation that released the outer side.`;
  if (Math.abs(state.w) >= 0.05) t += (ratio > 1.08 ? ` At ${bend}° the area pressing is about ${Math.round((1 - 1 / ratio) * 100)}% smaller than with balanced muscles, so the same load is squeezed onto less cartilage.` : '')
    + ` Repeated many times a day (stairs, squatting, getting up from a chair), this extra rubbing can soften and wear the cartilage behind the kneecap: chondromalacia patella. Exercises that strengthen the thigh and hip muscles are often part of treatment; your clinician will say what applies to you.`;
  if (c.area < 0.5) t = `<b>Straight knee:</b> the kneecap rests above its groove and hardly presses on it. It starts to press as the knee bends past about 10 to 20 degrees.` + (Math.abs(state.w) > 0.05 ? ` With this muscle weak it already sits a little toward the ${state.w > 0 ? 'outside' : 'inside'}.` : '');
  if (c.area < 0.5) { $('#status').innerHTML = `<p style="margin:0">${t}</p>`; $('#bend-o').textContent = `${bend}°`; wearStatus(); return; }
  $('#status').innerHTML = `<p style="margin:0">${t}</p><div class="bar" aria-hidden="true"><i class="o" style="width:${po}%"></i><i class="n" style="width:${100 - po}%"></i></div><div class="barl"><span>Outer side ${po}%</span><span>Inner side ${100 - po}%</span></div>`;
  $('#bend-o').textContent = `${bend}°`; wearStatus();
}
function wearStatus() {
  let mx = 0; for (let i = 0; i < wearAcc.length; i++) mx = Math.max(mx, wearAcc[i] / WEAR_FULL);
  const stage = mx < 0.02 ? 'healthy, no wear yet' : mx < 0.4 ? 'starting to soften where it is pressed hardest (like grade I)' : mx < 0.8 ? 'softened, with small cracks starting (like grade II)' : 'worn, with deeper cracks (like grade III)';
  $('#wear-n').textContent = String(bends);
  $('#wear-s').textContent = `Cartilage behind the kneecap: ${stage}.`;
}

// ---------- views ----------
const HOME = new THREE.Vector3(0, 1.2, 1.5);
const VIEWS = { front: [0.42, 0.14, 1], outside: [-1, 0.12, 0.25], inside: [1, 0.12, 0.25] };
let fly = null;
function flyTo(target, dir, dist, ms = 700) { fly = { t0: performance.now(), ms, p0: camera.position.clone(), q0: controls.target.clone(), p1: target.clone().addScaledVector(dir.clone().normalize(), dist), q1: target.clone() }; schedule(); }
function stepFly(now) {
  if (!fly) return; const k = ss(0, 1, (now - fly.t0) / fly.ms);
  camera.position.lerpVectors(fly.p0, fly.p1, k); controls.target.lerpVectors(fly.q0, fly.q1, k);
  if (k >= 1) fly = null;
}
const fitDist = (h) => h / (2 * Math.tan((camera.fov * D) / 2)) / Math.min(1, camera.aspect * 1.1);
function aimGroove(animate = true) {
  // look down the groove from above, along the kneecap's long axis (like a "sunrise" X-ray); the thigh bone above the
  // kneecap, the thigh muscles and the shin are hidden in this view
  const c = capC0.clone().applyMatrix4(Mcap), u = new THREE.Vector3(0, 1, 0).transformDirection(Mcap), f = new THREE.Vector3(0, 0, 1).transformDirection(Mcap);
  const dir = u.clone().multiplyScalar(Math.cos(28 * D)).addScaledVector(f, Math.sin(28 * D)).normalize();
  const t = c.clone().addScaledVector(f, -1.4);
  if (animate) flyTo(t, dir, fitDist(13));
  else { camera.position.copy(t).addScaledVector(dir, camera.position.distanceTo(controls.target)); controls.target.copy(t); }
}
// in the groove view the thigh bone fades out above the kneecap
function cutFemur() {
  const g = meshes.femur.geometry, col = g.attributes.color, R = rest.femur.col, P = rest.femur.pos;
  const on = state.view === 'groove', top = on ? capC0.clone().add(new THREE.Vector3(0, 1.6, 0)).applyMatrix4(Mcap).y + 0.6 : 0;
  for (let i = 0; i < col.count; i++) col.setW(i, on ? R[i * 4 + 3] * (1 - ss(top - 0.4, top + 0.4, P[i * 3 + 1])) : R[i * 4 + 3]);
  col.needsUpdate = true;
}
function setView(v) {
  state.view = v; $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  applyVisibility();
  if (v === 'groove') aimGroove();
  else flyTo(HOME, new THREE.Vector3(...VIEWS[v]), fitDist(26));
  placeArrows(); saveHash();
}
function applyVisibility() {
  const groove = state.view === 'groove';
  for (const id of [...SHIN, 'patellar_tendon', 'mcl', 'lcl']) meshes[id].visible = !groove;
  for (const id of MUSCLES) meshes[id].visible = state.muscles && !groove;
  meshes.quad_tendon.visible = !groove;
  cutFemur();
  for (const id of CAP) glass(meshes[id].material, state.glass);
  schedule();
}

function glass(m, on) { if (m.transparent === on) return; m.alphaHash = !on; m.transparent = on; m.opacity = on ? 0.28 : 1; m.depthWrite = !on; m.needsUpdate = true; }

// ---------- controls ----------
function setBend(v) { state.bend = clamp(+v, 0, 120); $('#bend').value = String(Math.round(state.bend)); pose(); saveHash(); }
function syncMuscleUI() {
  const m = state.w > 0.05 ? 'vmo' : state.w < -0.05 ? 'vl' : 'none';
  $$('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
  $$('[data-lv]').forEach((b) => { b.classList.toggle('on', m !== 'none' && Math.abs(+b.dataset.lv - Math.abs(state.w)) < 0.01); b.disabled = m === 'none'; });
}
function setW(w) { if (w !== state.w) resetWear(); state.w = w; state.level = Math.abs(w) || state.level; syncMuscleUI(); startWear(w); pose(); saveHash(); }
$('#bend').addEventListener('input', (e) => { stopPlay(); setBend(e.target.value); });
$$('[data-m]').forEach((b) => b.addEventListener('click', () => { const m = b.dataset.m; setW(m === 'vmo' ? state.level : m === 'vl' ? -state.level : 0); }));
$$('[data-lv]').forEach((b) => b.addEventListener('click', () => { state.level = +b.dataset.lv; if (state.w) setW(Math.sign(state.w) * state.level); }));
$('#skip').addEventListener('click', () => skipAhead(250));
$('#wear-reset').addEventListener('click', () => { resetWear(); pose(); });
function stopPlay() { if (!state.play) return; state.play = false; $('#play').setAttribute('aria-pressed', 'false'); }
$('#play').addEventListener('click', () => { state.play = !state.play; $('#play').setAttribute('aria-pressed', String(state.play)); state.playT0 = performance.now() - Math.acos(1 - state.bend / 50) / 1.2 * 1000; schedule(); });
$('#straight').addEventListener('click', () => { stopPlay(); setBend(0); });
$$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
const TOG = { 't-rub': 'rub', 't-muscles': 'muscles', 't-arrows': 'arrows', 't-glass': 'glass', 't-labels': 'labels' };
for (const [id, k] of Object.entries(TOG)) $(`#${id}`).addEventListener('click', () => { state[k] = !state[k]; $(`#${id}`).setAttribute('aria-pressed', String(state[k])); applyVisibility(); placeArrows(); saveHash(); });
function setTab(t) { state.tab = t; $$('[role="tab"]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t))); $$('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== t; }); $('#panel').classList.remove('folded'); $('#fold').setAttribute('aria-expanded', 'true'); }
$$('[role="tab"]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
$('#fold').addEventListener('click', () => { const f = $('#panel').classList.toggle('folded'); $('#fold').setAttribute('aria-expanded', String(!f)); $('#fold').textContent = f ? '▴' : '▾'; });
$('#share').addEventListener('click', async () => { saveHash(true); try { await navigator.clipboard.writeText(location.href); toast('Link copied: it opens this bend and muscle setting'); } catch { toast('Copy the address bar to share this view'); } });
$('#snap').addEventListener('click', () => { render(); canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `kneecap-${Math.round(state.bend)}deg${state.w ? '-weak-vmo' : ''}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); });
let toastT = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2600); }

// ---------- labels ----------
const labelEl = $('#labels');
labelEl.innerHTML = ['Kneecap', 'Thigh bone', 'Shin bone', 'VMO', 'Outer thigh muscle', 'Inner side', 'Outer side'].map((t) => `<span class="lb">${t}</span>`).join('');
const lbEls = [...labelEl.children];
const viewsEl = document.querySelector('.mv-views');
function placeLabels() {
  const W = canvas.clientWidth, H = canvas.clientHeight, topLimit = viewsEl.getBoundingClientRect().bottom + 4, IR = $('#inset').getBoundingClientRect();
  const at = (p, el, on = true) => { if (!on || !state.labels) { el.style.display = 'none'; return; } const q = p.clone().project(camera); if (q.z > 1 || Math.abs(q.x) > 1.05 || Math.abs(q.y) > 1.05) { el.style.display = 'none'; return; } const x = (q.x + 1) * W / 2, y = (1 - q.y) * H / 2; if (y < topLimit || (x > IR.left - 30 && x < IR.right + 30 && y > IR.top - 10 && y < IR.bottom + 10)) { el.style.display = 'none'; return; } el.style.display = ''; el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`; };
  const groove = state.view === 'groove', front = state.view === 'front';
  const cap = capC0.clone().applyMatrix4(Mcap);
  at(cap.clone().add(new THREE.Vector3(0, 0, 2.2)), lbEls[0], !groove);
  at(new THREE.Vector3(-0.5, 12, 0), lbEls[1], !state.muscles);
  at(new THREE.Vector3(0.3, -9, 1.2).applyMatrix4(Mshin), lbEls[2], !groove);
  lbEls[3].className = `lb ${state.w > 0.05 ? 'weak' : ''}`; lbEls[3].textContent = state.w > 0.05 ? `Weak inner thigh muscle (VMO)` : 'Inner thigh muscle (VMO)';
  at(new THREE.Vector3(3.6, 6.5, 4.2), lbEls[3], state.muscles && !groove);
  lbEls[4].className = `lb ${state.w < -0.05 ? 'weak' : ''}`; lbEls[4].textContent = state.w < -0.05 ? 'Weak outer thigh muscle' : 'Outer thigh muscle';
  at(new THREE.Vector3(-6.2, 9, 3.4), lbEls[4], state.muscles && !groove && (front || state.view === 'outside'));
  at(cap.clone().add(new THREE.Vector3(4.2, 0, 0)), lbEls[5], front || groove);
  at(cap.clone().add(new THREE.Vector3(-4.6, 0, 0)), lbEls[6], front || groove);
  // the small view's side labels: which side of the picture is the outer side
  const L = capC0.clone().add(new THREE.Vector3(-2, 0, 0)).applyMatrix4(Mcap).project(insetCam);
  const outLeft = L.x < 0;
  $('.km-side[data-s="out"]').style.left = outLeft ? '4px' : 'auto'; $('.km-side[data-s="out"]').style.right = outLeft ? 'auto' : '4px';
  $('.km-side[data-s="in"]').style.right = outLeft ? '4px' : 'auto'; $('.km-side[data-s="in"]').style.left = outLeft ? 'auto' : '4px';
}

// ---------- share state in the address (#…) ----------
let hashT = 0;
function saveHash(now) {
  const f = () => {
    const q = new URLSearchParams();
    q.set('a', String(Math.round(state.bend)));
    if (state.w) q.set('w', String(state.w));
    if (state.view !== 'front') q.set('v', state.view);
    if (!state.muscles) q.set('mu', '0'); if (!state.arrows) q.set('ar', '0'); if (state.glass) q.set('g', '1'); if (!state.labels) q.set('lab', '0'); if (!state.rub) q.set('rub', '0');
    history.replaceState(null, '', `#${q}`);
  };
  clearTimeout(hashT); if (now) f(); else hashT = setTimeout(f, 250);
}
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.has('a')) state.bend = clamp(+q.get('a') || 0, 0, 120);
  if (q.has('w')) { const w = clamp(+q.get('w') || 0, -1, 1), a = Math.abs(w); state.w = Math.sign(w) * (a > 0.8 ? 1 : a > 0.05 ? 0.6 : 0); }
  if (q.get('rub') === '0') state.rub = false;
  if (['front', 'outside', 'inside', 'groove'].includes(q.get('v'))) state.view = q.get('v');
  state.muscles = q.get('mu') !== '0'; state.arrows = q.get('ar') !== '0'; state.glass = q.get('g') === '1'; state.labels = q.get('lab') !== '0';
  if (q.get('play') === '1') state.play = true;
}

// ---------- layout and render loop ----------
function insetRect() { const r = $('#inset').getBoundingClientRect(); return { x: r.left, y: window.innerHeight - r.bottom, w: r.width, h: r.height }; }
function layout() {
  const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const r = $('#panel').getBoundingClientRect();
  if (w < 760) camera.setViewOffset(w, h, 0, (r.height - viewsEl.getBoundingClientRect().bottom) / 2, w, h);
  else camera.setViewOffset(w, h, -(r.right) / 2 + 8, 0, w, h);
  camera.updateProjectionMatrix(); schedule();
}
window.addEventListener('resize', layout);
new ResizeObserver(() => layout()).observe($('#panel'));
let raf = 0;
function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
function render() {
  renderer.setViewport(0, 0, canvas.clientWidth, canvas.clientHeight); renderer.setScissorTest(false); renderer.clear();
  insetLight.intensity = 0; renderer.render(scene, camera);
  // the back of the kneecap, seen from the groove; the arrows are not in this view
  const c = capC0.clone().applyMatrix4(Mcap), back = new THREE.Vector3(0, 0, -1).transformDirection(Mcap), u = new THREE.Vector3(0, 1, 0).transformDirection(Mcap);
  insetCam.position.copy(c).addScaledVector(back, 11.5); insetCam.up.copy(u); insetCam.lookAt(c); insetCam.updateMatrixWorld();
  const r = insetRect(); if (r.w < 20) return;
  insetLight.intensity = 3.2; if (state.glass) for (const id of CAP) glass(meshes[id].material, false);
  renderer.setScissor(r.x + 1, r.y + 1, r.w - 2, r.h - 2); renderer.setScissorTest(true); renderer.setClearColor(0x0b0f14, 0.94); renderer.clear(); renderer.setClearColor(0x000000, 0);
  renderer.setViewport(r.x, r.y + 14, r.w, r.h - 34);
  insetCam.aspect = r.w / (r.h - 34); insetCam.updateProjectionMatrix();
  renderer.render(scene, insetCam);
  renderer.setScissorTest(false); insetLight.intensity = 0; if (state.glass) for (const id of CAP) glass(meshes[id].material, true);
}
function frame(now) {
  raf = 0;
  if (state.play) {
    // down and up like a squat or a stair step: 0 to 100 degrees and back
    const t = (now - state.playT0) / 1000; state.bend = 50 * (1 - Math.cos(t * 1.2)); $('#bend').value = String(Math.round(state.bend)); wearTick(); pose();
  }
  stepFly(now);
  const moving = controls.update();
  render(); placeLabels();
  if (fly || state.play || moving) schedule();
}
controls.addEventListener('change', schedule);

// ---------- start ----------
(async () => {
  try {
    const data = await load();
    build(data);
    readHash();
    { const w0 = wearFor(0.6); let mx = 0; for (const v of w0) mx = Math.max(mx, v); WEAR_FULL = mx * WEAR_BENDS || 1; }
    for (const [id, k] of Object.entries(TOG)) $(`#${id}`).setAttribute('aria-pressed', String(state[k]));
    syncMuscleUI(); if (state.w) state.level = Math.abs(state.w);
    $('#bend').value = String(Math.round(state.bend)); $('#play').setAttribute('aria-pressed', String(state.play));
    layout();
    pose(); applyVisibility();
    camera.position.copy(HOME).addScaledVector(new THREE.Vector3(...VIEWS.front).normalize(), fitDist(26)); controls.target.copy(HOME);
    setView(state.view); if (fly) fly.ms = 1;
    startWear(state.w);
    $('#loading').classList.add('done');
    initEmbed({ name: 'knee-move' });
    window.__kneeMove = { state, setBend, setW, setView, solve, seatFor, contactFor, wearCache, K, camera, controls, meshes, Mcap, render };
    window.__ready = { ok: true };
    if (state.play) state.playT0 = performance.now();
    schedule();
  } catch (err) {
    console.error(err); $('#loading').textContent = 'Could not load the knee. Please reload the page.';
  }
})();

mountChat({
  extraContext: () => [`Kneecap Movement page (right knee): knee bent ${Math.round(state.bend)} degrees; weak muscle: ${state.w > 0 ? 'inner thigh (VMO)' : state.w < 0 ? 'outer thigh (vastus lateralis)' : 'none'} ${state.w ? (Math.abs(state.w) > 0.8 ? '(very weak)' : '(weak)') : ''}; bends so far ${bends}. ${$('#status').textContent.replace(/\s+/g, ' ').trim()}`],
  suggestions: () => ['Explain chondromalacia patella to a patient in simple words.', 'Which exercises strengthen the VMO?', 'What else makes the kneecap track to the outside?'],
});
