// Jaw Joint (TMJ) page (jaw.html). The skull, jaw and teeth are scanned (BodyParts3D, public/jaw/ built by
// scripts/build-jaw.mjs from public/head/); the jaw joint discs, the elastic tissue behind them (retrodiscal tissue),
// the joint lining and the chewing muscles (masseter, temporalis, lateral pterygoid) are modelled here and move with
// the jaw. Frame: cm, +X toward the person's left, +Y up, +Z front (same as the head page).
// How the jaw moves (simplified, for review): the jaw turns about a line through both jaw balls (condyles) and each
// condyle slides forward and down along the shape of its socket (fossa) and the bump in front (articular eminence),
// read from the scanned temporal bone. Opening a little is turning only; opening wide adds the slide. If one condyle
// slides less than the other the chin swings toward the side that slides less. Each condition changes the slide and the
// disc: see CONDITIONS in jaw-conditions.js for the words and the sources.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { makeMaterials } from './materials.js';
import { APP_VERSION } from './version.js';
import { initEmbed } from './embed.js';
import { lockPageZoom } from './touch.js';
import { mountChat } from './chat.js';
import { CONDITIONS, BY_ID, NORMAL_MM } from './jaw-conditions.js';
lockPageZoom();
import './style.css';
import './spine-move.css';
import './jaw.css';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const D = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const QS = new URLSearchParams(location.search);
const PATIENT = QS.get('patient') === '1';
$('#version').textContent = `v${APP_VERSION}`;

// ---------- the model's numbers (simplified, for review) ----------
const OPEN_MM = 46;          // healthy widest opening between the front teeth (incl. their overlap), mm
const SLIDE_Z = 0.85;        // cm the condyle slides forward from the socket to under the top of the bump (s = 1)
const SLIDE_FROM = 0.18;     // opening (0..1) where the slide starts; below it the jaw only turns
const CLICK_OPEN = 0.36, CLICK_CLOSE = 0.07; // disc displacement with reduction: where it pops back / slips off again
const LOCK_SLIDE = 0.12;     // closed lock: how far the blocked condyle can still slide
const DISLOC_OPEN = 1.05;    // past this opening the condyle passes the top of the bump and is caught in front of it
// the underside of the right temporal bone above the condyle (side view, x = -4.3 to -4.7): z (front) -> y (up), cm,
// read from the scan (the socket is deepest at z 1.4, the bump's crest at z 2.3); the left side is the mirror image
const ROOF = [[0.6, -2.05], [0.9, -1.85], [1.2, -1.49], [1.4, -1.45], [1.6, -1.52], [1.8, -1.66], [2.0, -1.8], [2.2, -1.86], [2.4, -1.85], [2.6, -1.79], [2.8, -1.68], [3.0, -1.57], [3.2, -1.48], [3.4, -1.37], [3.7, -1.2]];
const ROOF_LIFT = 0.13; // the scan's condyle sits tight in its socket; the slipped disc and the side cut use a socket this much higher (cm) so the disc fits
const roof = (z) => { if (z <= ROOF[0][0]) return ROOF[0][1]; for (let i = 1; i < ROOF.length; i++) if (z <= ROOF[i][0]) { const [a, ya] = ROOF[i - 1], [b, yb] = ROOF[i]; return lerp(ya, yb, (z - a) / (b - a)); } return ROOF[ROOF.length - 1][1]; };

// ---------- renderer / scene ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32;
const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 600);
const rig = new THREE.Group(); camera.add(rig); scene.add(camera);
const key = new THREE.DirectionalLight(0xfff1e0, 2.0); key.position.set(-12, 14, 10); rig.add(key); rig.add(key.target);
const fill = new THREE.DirectionalLight(0xdbe8ff, 0.55); fill.position.set(14, 2, 8); rig.add(fill); rig.add(fill.target);
const rimL = new THREE.DirectionalLight(0xcfe0ff, 1.4); rimL.position.set(4, 10, -16); rig.add(rimL); rig.add(rimL.target);
for (const l of [key, fill, rimL]) l.target.position.set(0, 0, -60);
scene.add(new THREE.HemisphereLight(0x9fb4cc, 0x2a2018, 0.3));
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 3; controls.maxDistance = 120;
controls.screenSpacePanning = true; controls.zoomToCursor = true;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

// ---------- state ----------
const state = { cond: 'healthy', side: 'right', open: 0, play: false, playT0: 0, labels: true, muscles: true, glass: true, cut: true, guard: false, view: 'joint', tab: 'move' };
// per side: disc back on the condyle (1) or slipped in front of it (0), animated toward its target for a visible snap
const disc = { R: { r: 1, to: 1 }, L: { r: 1, to: 1 } };
let dislocated = false, reducing = null, clench = 0, clenchT0 = -1e9, clickFx = { R: 0, L: 0 }, lastOpen = 0, grind = 0;
const meshes = {}, rest = {};

// ---------- load (same format as the other pages, see loadAnatomy in src/main.js) ----------
async function load() {
  const base = import.meta.env.BASE_URL;
  const [man, data] = await Promise.all([fetch(`${base}jaw/manifest.json`).then((r) => r.json()), fetch(`${base}jaw/anatomy.dat`).then((r) => r.arrayBuffer())]);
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
      const o = 0.15 + 0.85 * (ao[i] / 255); col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = o; col[i * 4 + 3] = 1;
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
const JAW = ['mandible', 'lower_teeth'];
const mats = makeMaterials();
const SIDE = { R: -1, L: 1 };
const LM = { R: {}, L: {} }; // landmarks per side: top (condyle top), H (condyle centre), clear (gap to the roof)
let MID = V(), WIDTH = 8.8, INC_U = V(), INC_L = V(), THETA_MAX = 28 * D;
const jawM = new THREE.Matrix4(), discM = { R: new THREE.Matrix4(), L: new THREE.Matrix4() };
const slide = { R: 0, L: 0 };
const ray = new THREE.Raycaster();
function hit(ids, from, dir) { ray.set(from, dir.normalize()); ray.far = 30; const h = ray.intersectObjects(ids.map((id) => meshes[id]).filter(Boolean), false); return h.length ? h[0].point : null; }

function build(data) {
  for (const id of Object.keys(data)) {
    const mesh = new THREE.Mesh(geom(data[id]), mats.bone()); mesh.name = id; mesh.userData = { id };
    if (JAW.includes(id)) mesh.matrixAutoUpdate = false;
    meshes[id] = mesh; rest[id] = data[id]; scene.add(mesh);
  }
  // teeth a little whiter than bone
  for (const id of ['upper_teeth', 'lower_teeth']) meshes[id].material.color.set(0xf1ead8);
  scene.updateMatrixWorld(true);
  // landmarks
  const P = rest.mandible.pos;
  for (const k of ['R', 'L']) {
    const s = SIDE[k]; let top = null;
    for (let i = 0; i < P.length; i += 3) if (Math.sign(P[i]) === s && Math.abs(P[i]) > 2 && P[i + 2] < 2.2 && (!top || P[i + 1] > top.y)) top = V(P[i], P[i + 1], P[i + 2]);
    // condyle head: points within 6 mm of its top; centre across, and 5 mm below the top
    const c = V(); let n = 0; for (let i = 0; i < P.length; i += 3) if (Math.sign(P[i]) === s && P[i + 1] > top.y - 0.6 && P[i + 2] < 2.2 && P[i + 2] > 0.9) { c.x += P[i]; n++; }
    const H = V(c.x / n, top.y - 0.5, top.z);
    LM[k] = { s, top, H, clear: roof(top.z) - top.y };
  }
  MID = LM.R.H.clone().lerp(LM.L.H, 0.5); WIDTH = LM.L.H.x - LM.R.H.x;
  // front teeth: lowest point of the upper incisors, highest of the lower, near the middle
  const tip = (id, best) => { const Q = rest[id].pos; let b = null; for (let i = 0; i < Q.length; i += 3) if (Math.abs(Q[i]) < 0.5 && Q[i + 2] > 8.5 && (!b || best(Q[i + 1], b.y))) b = V(Q[i], Q[i + 1], Q[i + 2]); return b; };
  INC_U = tip('upper_teeth', (y, b) => y < b); INC_L = tip('lower_teeth', (y, b) => y > b);
  // how far the jaw turns: healthy widest opening = OPEN_MM
  let lo = 12 * D, hi = 50 * D;
  for (let it = 0; it < 30; it++) { THETA_MAX = (lo + hi) / 2; poseMatrix(1, slideFor('healthy', 1), slideFor('healthy', 1), jawM); if (openingMM(jawM) > OPEN_MM) hi = THETA_MAX; else lo = THETA_MAX; }
  for (const k of ['R', 'L']) { buildDisc(k); buildRetro(k); buildCapsule(k); }
  buildMuscles();
  buildOverlays();
}

// ---------- jaw pose ----------
function slideFor(cond, o) {
  if (o <= 1) return ss(SLIDE_FROM, 1, o);
  return 1 + (o - 1) / 0.2 * 0.9; // past the widest normal opening (dislocation): on over the bump
}
// where the condyle's top is for a slide s (0 = in the socket, 1 = under the crest of the bump, > 1 in front of it)
function condDelta(k, s, drop = 0) {
  const L = LM[k], z = L.top.z + SLIDE_Z * s, y = roof(z) - L.clear;
  return V(0, y - L.top.y + drop, z - L.top.z);
}
function poseMatrix(o, sR, sL, out, drop = 0, yawExtra = 0) {
  const dR = condDelta('R', sR, drop), dL = condDelta('L', sL, drop);
  const avg = dR.clone().add(dL).multiplyScalar(0.5);
  const yaw = Math.asin(clamp(-(dL.z - dR.z) / WIDTH, -1, 1)) + yawExtra, roll = Math.asin(clamp((dL.y - dR.y) / WIDTH, -1, 1));
  const th = THETA_MAX * (o <= 1 ? o : 1 + (o - 1) * 1.6);
  const m = new THREE.Matrix4().makeTranslation(MID.x + avg.x, MID.y + avg.y, MID.z + avg.z)
    .multiply(new THREE.Matrix4().makeRotationZ(roll)).multiply(new THREE.Matrix4().makeRotationY(yaw))
    .multiply(new THREE.Matrix4().makeRotationX(th)).multiply(new THREE.Matrix4().makeTranslation(-MID.x, -MID.y, -MID.z));
  return out.copy(m);
}
function openingMM(M) { const l = INC_L.clone().applyMatrix4(M); return (INC_U.y - l.y + (INC_L.y - INC_U.y)) * 10; }
function chinShiftMM(M) { return (INC_L.clone().applyMatrix4(M).x - INC_L.x) * 10; } // + = toward the person's left

const affected = (k) => state.side === 'both' || (state.side === 'right' ? k === 'R' : k === 'L');
const BILATERAL = { muscle: true, grind: true, stuck: true, healthy: false };
const isAff = (k) => BILATERAL[state.cond] || affected(k);
// the widest the jaw can open with this condition (fraction of the healthy opening)
function maxOpen() {
  const c = state.cond;
  if (c === 'lock') return state.side === 'both' ? 0.5 : 0.62;
  if (c === 'worn') return 0.9;
  if (c === 'stuck') return 1.2;
  return 1;
}
function sideSlide(k, o) {
  const c = state.cond, base = slideFor(c, o);
  if (!isAff(k)) return Math.min(base, 1);
  if (c === 'click') return lerp(base * 0.45, base, disc[k].r);
  if (c === 'lock') return Math.min(base, LOCK_SLIDE);
  if (c === 'worn') return base * 0.92;
  return base;
}
function pose(now = performance.now()) {
  let o = state.open, drop = 0, yawX = 0;
  const c = state.cond;
  // disc displacement with reduction: pop back on opening past CLICK_OPEN, slip off again near closing
  for (const k of ['R', 'L']) {
    const d = disc[k];
    if (c === 'click' && isAff(k)) { if (o >= CLICK_OPEN && d.to === 0) { d.to = 1; clickFx[k] = now; } else if (o <= CLICK_CLOSE && d.to === 1) { d.to = 0; clickFx[k] = -now; } }
    else if ((c === 'lock') && isAff(k)) d.to = 0;
    else d.to = 1;
  }
  if (reducing) { const t = reducing.t; o = lerp(reducing.o0, 0, ss(0.3, 1, t)); drop = -0.42 * ss(0, 0.28, t) * (1 - ss(0.55, 0.8, t)); }
  if (c === 'grind') { yawX = grind * 3.2 * D; }
  const sR = c === 'grind' ? sideSlide('R', o) + Math.max(0, -grind) * 0.45 : sideSlide('R', o), sL = c === 'grind' ? sideSlide('L', o) + Math.max(0, grind) * 0.45 : sideSlide('L', o);
  slide.R = sR; slide.L = sL; state.effOpen = o;
  poseMatrix(o, sR, sL, jawM, drop, 0);
  for (const id of JAW) { meshes[id].matrix.copy(jawM); meshes[id].matrixWorldNeedsUpdate = true; }
  for (const k of ['R', 'L']) poseDisc(k, o);
  updateRetro(); updateMuscles(now); updateCapsules(now); updateOverlays();
  status();
}

// ---------- the disc (modelled): a pad over the condyle, thick at the back (posterior band) and front (anterior band),
// thin in the middle (intermediate zone). Built round the condyle centre H at rest: b = angle from straight up, + toward
// the front; r = distance from H. ----------
const B0 = -0.55, B1 = 1.2, RIN = 0.5;
const thick = (b) => 0.055 + 0.16 * Math.exp(-(((b - 0.02) / 0.2) ** 2)) + 0.1 * Math.exp(-(((b - 0.9) / 0.15) ** 2));
const discObj = { R: null, L: null };
function discPoint(k, b, u, f = 1, w = 1) {
  // u: angle round the cross-section (0..2pi); f: thickness scale; w: width scale
  const L = LM[k], e = (b - B0) / (B1 - B0), end = Math.pow(Math.max(0, Math.sin(Math.PI * e)), 0.35);
  const t = thick(b) * f * end, wid = 0.8 * w * Math.pow(Math.max(0, Math.sin(Math.PI * e)), 0.25);
  const r = RIN + 0.02 + t / 2 + (t / 2) * Math.sin(u) * Math.pow(Math.abs(Math.cos(u)) < 1 ? 1 : 1, 1);
  const x = L.H.x + wid * Math.cos(u) * 0.98 * (0.85 + 0.15 * Math.cos(b * 2));
  return V(x, L.H.y + r * Math.cos(b), L.H.z + r * Math.sin(b));
}
function buildDisc(k) {
  const NB = 40, NU = 24, n = (NB + 1) * NU;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4).fill(1), idx = [];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  for (let i = 0; i < NB; i++) for (let j = 0; j < NU; j++) { const a = i * NU + j, b = i * NU + (j + 1) % NU, c = (i + 1) * NU + j, d = (i + 1) * NU + (j + 1) % NU; idx.push(a, c, b, b, c, d); }
  g.setIndex(idx);
  const m = mats.jawdisc(); m.color.set(0xd6e2ea);
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2;
  mesh.userData = { NB, NU };
  discObj[k] = mesh; scene.add(mesh);
}
const dshape = { R: { f: 1, w: 1, hole: false, push: 0 }, L: { f: 1, w: 1, hole: false, push: 0 } };
// slipped (r = 0): the disc no longer wraps the condyle; it lies under the back slope of the bump, in front of the
// condyle, pushed forward a little as the condyle slides into it
function roofPoint(k, b, u, f, w, push) {
  const L = LM[k], e = (b - B0) / (B1 - B0), end = Math.pow(Math.max(0, Math.sin(Math.PI * e)), 0.35);
  const tb = f > 1 ? 0.19 * f * Math.pow(Math.sin(Math.PI * e), 0.7) : thick(b) * f;
  const t = f > 1 ? tb : tb * end, wid = 0.8 * w * Math.pow(Math.max(0, Math.sin(Math.PI * e)), 0.25);
  const z = L.top.z + 0.1 + e * (f > 1 ? 0.7 : 1.0) + push, y = roof(z) + ROOF_LIFT - 0.02 - tb / 2;
  return V(L.H.x + wid * Math.cos(u) * 0.98, y + (t / 2) * Math.sin(u), z);
}
function discWorld(k, b, u, f = dshape[k].f, w = dshape[k].w) {
  const r = disc[k].r, on = discPoint(k, b, u, f, w).applyMatrix4(discM[k]);
  if (r >= 0.999) return on;
  return roofPoint(k, b, u, f, w, dshape[k].push).lerp(on, r);
}
function shapeDisc(k) {
  const mesh = discObj[k], { NB, NU } = mesh.userData, { hole } = dshape[k];
  const P = mesh.geometry.attributes.position, C = mesh.geometry.attributes.color;
  for (let i = 0; i <= NB; i++) for (let j = 0; j < NU; j++) {
    const b = B0 + (B1 - B0) * (i / NB), u = (j / NU) * Math.PI * 2, p = discWorld(k, b, u), v = i * NU + j;
    P.setXYZ(v, p.x, p.y, p.z);
    // a worn-through hole in the thin middle: dark red
    let h = 0; if (hole) { const dx = (p.x - LM[k].H.x) / 0.28, db = (b - 0.42) / 0.16; h = Math.exp(-(dx * dx + db * db) * 1.4); }
    C.setXYZW(v, 1 - 0.55 * h, 1 - 0.85 * h, 1 - 0.85 * h, 1);
  }
  P.needsUpdate = true; C.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
}
// the disc's pose on the condyle: it slides with the condyle and tilts back as the condyle slides, so its thin middle
// stays between the condyle and the bump
function discPose(k, o, out) {
  const L = LM[k], s = slide[k];
  const T = condDelta(k, s), A = -0.42 * Math.min(s, 1.2) + (s > 1 ? -0.4 * (s - 1) : 0);
  return out.makeTranslation(L.H.x + T.x, L.H.y + T.y, L.H.z + T.z).multiply(new THREE.Matrix4().makeRotationX(A)).multiply(new THREE.Matrix4().makeTranslation(-L.H.x, -L.H.y, -L.H.z));
}
function poseDisc(k, o) {
  const c = state.cond, aff = isAff(k), d = dshape[k], dz = condDelta(k, slide[k]).z;
  d.f = c === 'lock' && aff ? 1.7 : c === 'worn' && aff ? 0.55 : 1; d.w = c === 'lock' && aff ? 0.85 : 1; d.hole = c === 'worn' && aff;
  d.push = (c === 'lock' ? 0.7 : 0.35) * dz;
  discPose(k, o, discM[k]); shapeDisc(k);
}

// ---------- tissue behind the disc (retrodiscal tissue, bilaminar zone): from the back of the disc to the back of the
// socket (upper layer) and to the back of the condyle neck (lower layer). Pink; red when the condyle presses on it. ----------
const retro = { R: null, L: null };
function buildRetro(k) {
  const NU = 10, NV = 12, g = new THREE.BufferGeometry(), n = (NU + 1) * NV;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const idx = []; for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * NV + j, b = i * NV + (j + 1) % NV, c = (i + 1) * NV + j, d = (i + 1) * NV + (j + 1) % NV; idx.push(a, c, b, b, c, d); }
  g.setIndex(idx);
  const m = new THREE.MeshStandardMaterial({ color: 0xd98a92, roughness: 0.55, emissive: 0x000000, transparent: true, opacity: 0.92 });
  const mesh = new THREE.Mesh(g, m); mesh.userData = { NU, NV }; mesh.renderOrder = 2;
  retro[k] = mesh; scene.add(mesh);
}
function updateRetro() {
  for (const k of ['R', 'L']) {
    const mesh = retro[k], { NU, NV } = mesh.userData, L = LM[k], P = mesh.geometry.attributes.position;
    const end = discWorld(k, B0 + 0.03, 0, undefined, 0); end.x = L.H.x;
    const sup = V(L.H.x, roof(L.top.z - 0.55) + ROOF_LIFT * 0.5 - 0.05, L.top.z - 0.58), inf = V(L.H.x, L.H.y - 0.45, L.H.z - 0.48).applyMatrix4(jawM);
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, top = end.clone().lerp(sup, u), bot = end.clone().lerp(inf, u);
      const thick = 0.25 + 0.75 * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2);
      for (let j = 0; j < NV; j++) {
        const a = (j / NV) * Math.PI * 2, v = (1 + Math.sin(a)) / 2, p = bot.clone().lerp(top, 0.5 + (v - 0.5) * thick);
        p.x = L.H.x + Math.cos(a) * 0.72 * (0.5 + 0.5 * thick); P.setXYZ(i * NV + j, p.x, p.y, p.z);
      }
    }
    P.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
    // pinched: the condyle sits on it while the disc is in front (clicking jaw before the click, or a locked jaw)
    const pinch = isAff(k) && (state.cond === 'click' || state.cond === 'lock') ? 1 - disc[k].r : 0;
    mesh.material.color.setRGB(lerp(0.85, 0.92, pinch), lerp(0.54, 0.25, pinch), lerp(0.57, 0.25, pinch));
    mesh.material.emissive.setRGB(0.35 * pinch, 0.02 * pinch, 0.02 * pinch);
  }
}

// ---------- joint lining (capsule), drawn only when it is irritated: a red glow round the joint ----------
const capsule = { R: null, L: null };
function buildCapsule(k) {
  const m = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); mesh.renderOrder = 3; capsule[k] = mesh; scene.add(mesh);
}
function updateCapsules(now) {
  for (const k of ['R', 'L']) {
    const on = isAff(k) && state.cond === 'arthralgia', mesh = capsule[k];
    mesh.visible = on; if (!on) continue;
    const L = LM[k], c = L.H.clone().add(condDelta(k, slide[k] * 0.6)).add(V(0, 0.2, 0.1));
    mesh.position.copy(c); mesh.scale.set(0.95, 0.62, 0.9);
    mesh.material.opacity = (state.cond === 'worn' ? 0.12 : 0.22) + 0.1 * Math.sin(now / 380);
  }
}

// ---------- chewing muscles (modelled strands): masseter (cheek), temporalis (temple fan), lateral pterygoid (in front
// of the joint, two heads: upper to the disc, lower to the condyle neck) ----------
const MUS = { masseter: [], temporalis: [], pterygoid: [] };
const musMat = {};
function tube(pts, radii, out, n = 22, m = 12) {
  // a strand along a smooth curve with a changing radius (fusiform)
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const g = new THREE.BufferGeometry(), N = (n + 1) * m;
  const pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), col = new Float32Array(N * 4).fill(1);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const idx = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = (i + 1) * m + j, d = (i + 1) * m + (j + 1) % m; idx.push(a, b, c, b, d, c); }
  g.setIndex(idx); g.userData = { curve, radii, n, m, out };
  setTube(g, pts);
  return g;
}
function setTube(g, pts) {
  // cross-section: an ellipse, broad across the muscle (b) and thin out from the bone (o); o = the side's outward X
  const { radii, n, m, out } = g.userData; const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const P = g.attributes.position, UV = g.attributes.uv; const T = V(), O = V(), B = V();
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = curve.getPointAt(t); curve.getTangentAt(t, T);
    O.copy(out).addScaledVector(T, -out.dot(T)).normalize(); B.crossVectors(T, O).normalize();
    const e = lerp(radii[0], radii[2], t), rr = Math.max(0.04, e + (radii[1] - e) * Math.sin(Math.PI * t) ** 0.7), th = rr * radii[3];
    for (let j = 0; j < m; j++) {
      const a = (j / m) * Math.PI * 2, ca = Math.cos(a) * rr, sa = Math.sin(a) * th;
      P.setXYZ(i * m + j, c.x + ca * B.x + sa * O.x, c.y + ca * B.y + sa * O.y, c.z + ca * B.z + sa * O.z);
      UV.setXY(i * m + j, t * 1.5, j / m);
    }
  }
  P.needsUpdate = true; UV.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
}
const strands = []; // { group, side, pts(): Vector3[], geo, mesh, base radii }
function buildMuscles() {
  for (const grp of ['masseter', 'temporalis', 'pterygoid']) { const m = mats.muscle(); m.color.set(0xd27a6e); m.emissive = new THREE.Color(0); musMat[grp] = m; }
  const BONES_R = ['right_zygomatic_bone', 'right_temporal_bone'], BONES_L = ['left_zygomatic_bone', 'left_temporal_bone'];
  const WALL_R = ['right_temporal_bone', 'right_parietal_bone', 'frontal_bone', 'sphenoid_bone', 'right_zygomatic_bone'], WALL_L = ['left_temporal_bone', 'left_parietal_bone', 'frontal_bone', 'sphenoid_bone', 'left_zygomatic_bone'];
  const inv = new THREE.Matrix4();
  for (const k of ['R', 'L']) {
    const s = SIDE[k], arch = k === 'R' ? BONES_R : BONES_L, wall = k === 'R' ? WALL_R : WALL_L;
    // masseter: from the underside of the cheekbone arch down and back to the outer face of the jaw near its angle
    const MO = [[6.3, -8.4, 4.9], [5.8, -8.2, 4.3], [5.2, -7.95, 3.7], [4.6, -7.6, 3.15], [4.0, -7.1, 2.75], [3.4, -6.5, 2.45], [2.8, -5.7, 2.3]];
    MO.forEach(([zo, yi, zi], j) => {
      let o = null; for (const x of [6.0, 5.8, 6.2, 5.6]) { o = hit(arch, V(s * x, -6, zo), V(0, 1, 0)); if (o) break; }
      if (!o) o = V(s * 5.9, roof(Math.min(zo, 3.6)) - 0.4, zo);
      o.add(V(0, -0.12, 0)); o.x = s * 5.75;
      const ins = hit(['mandible'], V(s * 10, yi, zi), V(-s, 0, 0)) || V(s * 4.5, yi, zi); ins.x += s * 0.3;
      const insJ = ins.clone(); // in the jaw's rest frame
      strands.push({ grp: 'masseter', k, j, rad: [0.3, 0.46, 0.32, 0.5], pts: () => { const i = insJ.clone().applyMatrix4(jawM); const mid = o.clone().lerp(i, 0.5); mid.x = s * Math.max(Math.abs(mid.x) + 0.2, 5.5); return [o, mid, i]; } });
    });
    // temporalis: a fan on the side of the skull, through the gap inside the cheekbone arch, to the coronoid process
    let cor = null; const Pm = rest.mandible.pos; for (let i = 0; i < Pm.length; i += 3) if (Math.sign(Pm[i]) === s && Pm[i + 2] > 4.8 && Pm[i + 2] < 6.2 && Math.abs(Pm[i]) > 3.5 && (!cor || Pm[i + 1] > cor.y)) cor = V(Pm[i], Pm[i + 1], Pm[i + 2]);
    const TO = [[3.8, -1.8], [4.5, -0.8], [4.9, 0.3], [5.1, 1.4], [5.0, 2.4], [4.5, 3.3], [3.6, 4.1], [2.5, 4.7]];
    TO.forEach(([yo, zo], j) => {
      const o = (hit(wall, V(s * 12, yo, zo), V(-s, 0, 0)) || V(s * 6.8, yo, zo)).add(V(s * 0.22, 0, 0));
      const ym = lerp(yo, 0.6, 0.55), zm = lerp(zo, 4.0, 0.55);
      const m1 = (hit(wall, V(s * 12, ym, zm), V(-s, 0, 0)) || V(s * 6.4, ym, zm)).add(V(s * 0.3, 0, 0));
      const win = V(s * 5.3, -1.35, 3.45 + 0.1 * j);
      const ins = cor.clone().add(V(s * 0.05, -0.12 * Math.max(0, j - 3) - 0.05, -0.06 * j + 0.2));
      strands.push({ grp: 'temporalis', k, j, rad: [0.42, 0.34, 0.12, 0.35], pts: () => [o, m1, win, ins.clone().applyMatrix4(jawM)] });
    });
    // lateral pterygoid: from the outer plate of the pterygoid bone (inside, in front) back to the condyle neck (lower
    // head) and to the front of the disc (upper head)
    const L = LM[k];
    const oInf = V(s * 2.2, -3.5, 3.7), oSup = V(s * 2.9, -2.55, 3.55);
    strands.push({ grp: 'pterygoid', k, j: 0, rad: [0.22, 0.32, 0.2, 0.8], pts: () => { const i = V(L.H.x - s * 0.15, L.H.y - 0.5, L.H.z + 0.42).applyMatrix4(jawM); return [oInf, oInf.clone().lerp(i, 0.5).add(V(0, -0.15, 0)), i]; } });
    strands.push({ grp: 'pterygoid', k, j: 1, rad: [0.16, 0.22, 0.12, 0.8], pts: () => { const i = discWorld(k, B1 - 0.08, 0, undefined, 0); i.x = L.H.x - s * 0.1; return [oSup, oSup.clone().lerp(i, 0.5), i]; } });
  }
  void inv;
  poseMatrix(0, 0, 0, jawM); for (const k of ['R', 'L']) discPose(k, 0, discM[k]);
  for (const st of strands) { st.geo = tube(st.pts(), st.rad, V(SIDE[st.k], 0, 0)); st.mesh = new THREE.Mesh(st.geo, musMat[st.grp]); st.mesh.renderOrder = 1; MUS[st.grp].push(st.mesh); scene.add(st.mesh); }
}
let lastMus = '';
function updateMuscles(now) {
  const key = jawM.elements.map((v) => v.toFixed(4)).join() + discM.R.elements[13].toFixed(4) + discM.L.elements[13].toFixed(4) + discM.R.elements[14].toFixed(4) + discM.L.elements[14].toFixed(4) + state.cond + clench.toFixed(2);
  if (key !== lastMus) {
    lastMus = key;
    const bulk = state.cond === 'grind' ? 1.25 : 1;
    for (const st of strands) {
      const r = st.rad.slice(); if (st.grp !== 'pterygoid') { r[1] *= bulk * (1 + 0.12 * clench); }
      st.geo.userData.radii = r; setTube(st.geo, st.pts());
    }
  }
  // glow: sore muscles (myofascial pain) red, overworked (grinding) orange, pulling (dislocation) red
  const c = state.cond, pulse = 0.5 + 0.5 * Math.sin(now / 300);
  const glow = { masseter: 0, temporalis: 0, pterygoid: 0 }; let col = 0xff2a1a;
  if (c === 'muscle') { glow.masseter = glow.temporalis = 0.35 + 0.25 * pulse; }
  if (c === 'grind') { glow.masseter = glow.temporalis = 0.15 + 0.45 * clench; col = 0xff7a1a; }
  if (c === 'stuck' && (dislocated || state.effOpen > DISLOC_OPEN)) { glow.masseter = glow.temporalis = glow.pterygoid = 0.3 + 0.2 * pulse; }
  for (const g of Object.keys(glow)) { musMat[g].emissive.set(col); musMat[g].emissiveIntensity = glow[g]; }
}

// ---------- overlays: worn condyle and bump (osteoarthritis), worn teeth (grinding), night guard, pain spots ----------
const over = {};
let guard = null; const spots = [];
function overlayFor(id) {
  const src = meshes[id].geometry, g = new THREE.BufferGeometry();
  g.setAttribute('position', src.attributes.position); g.setAttribute('normal', src.attributes.normal); g.setIndex(src.index);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(src.attributes.position.count * 4), 4));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.renderOrder = 4; mesh.visible = false; scene.add(mesh); over[id] = mesh; return mesh;
}
function buildOverlays() {
  for (const id of ['mandible', 'lower_teeth', 'upper_teeth', 'right_temporal_bone', 'left_temporal_bone']) overlayFor(id);
  // night guard: a shell just outside the upper teeth
  const src = rest.upper_teeth, g = new THREE.BufferGeometry(), p = src.pos.slice();
  for (let i = 0; i < p.length; i++) p[i] += src.nrm[i] * 0.07;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(src.idx), 1)); g.computeVertexNormals();
  guard = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xa9d8ff, roughness: 0.15, transparent: true, opacity: 0.42, depthWrite: false, clearcoat: 1 }));
  guard.renderOrder = 5; guard.visible = false; scene.add(guard);
  // pain spots: where muscle pain is often felt (referred): temple, in front of the ear, back teeth
  const mk = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.35, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); m.renderOrder = 6; m.visible = false; scene.add(m); return m; };
  for (const k of ['R', 'L']) {
    const s = SIDE[k], wall = k === 'R' ? ['right_temporal_bone', 'right_parietal_bone', 'frontal_bone', 'sphenoid_bone'] : ['left_temporal_bone', 'left_parietal_bone', 'frontal_bone', 'sphenoid_bone'];
    const temple = (hit(wall, V(s * 12, 3.0, 2.2), V(-s, 0, 0)) || V(s * 6.9, 3, 2.2)).add(V(s * 0.55, 0, 0));
    spots.push({ k, what: 'temple', p: temple, r: 1.3, mesh: mk() });
    spots.push({ k, what: 'ear', p: V(s * 6.5, -1.7, 0.4), r: 0.9, mesh: mk() });
    spots.push({ k, what: 'teeth', p: V(s * 2.9, -6.4, 6.2), r: 0.9, mesh: mk() });
  }
}
let worn = { R: 0, L: 0 };
function deformCondyle() {
  // osteoarthritis: flatten the top of the affected condyle and grow a lip of bone (spur) at its front
  const want = { R: state.cond === 'worn' && isAff('R') ? 1 : 0, L: state.cond === 'worn' && isAff('L') ? 1 : 0 };
  if (want.R === worn.R && want.L === worn.L) return; worn = want;
  const g = meshes.mandible.geometry, P = g.attributes.position, R0 = rest.mandible.pos;
  for (let i = 0; i < P.count; i++) {
    let x = R0[i * 3], y = R0[i * 3 + 1], z = R0[i * 3 + 2];
    const k = x < 0 ? 'R' : 'L', L = LM[k];
    if (worn[k] && Math.abs(x) > 2.5 && z < 2.4 && y > L.top.y - 0.9) {
      const flat = L.top.y - 0.16;
      if (y > flat) y = flat + (y - flat) * 0.3;
      // spur: the front of the head, just below the top, pulled forward and down
      const dz = z - (L.top.z + 0.25), dy = y - (L.top.y - 0.3);
      if (dz > 0) { const w = Math.exp(-(dy * dy) / 0.02) * ss(0, 0.3, dz); z += 0.16 * w; y -= 0.06 * w; }
    }
    P.setXYZ(i, x, y, z);
  }
  P.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  if (over.mandible) { over.mandible.geometry.attributes.position = P; over.mandible.geometry.attributes.normal = g.attributes.normal; }
}
function paint(id, fn) {
  const o = over[id]; const C = o.geometry.attributes.color, P = rest[id].pos, N = rest[id].nrm; let any = false;
  for (let i = 0; i < C.count; i++) { const c = fn(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (c) { C.setXYZW(i, c[0], c[1], c[2], c[3]); any = true; } else C.setXYZW(i, 0, 0, 0, 0); }
  C.needsUpdate = true; o.visible = any;
}
let paintKey = '';
function updateOverlays() {
  deformCondyle();
  const c = state.cond, key = `${c}|${state.side}`;
  if (key !== paintKey) {
    paintKey = key;
    // worn joint: brownish-red worn surface on the condyle top and the back of the bump
    paint('mandible', (x, y, z) => { const k = x < 0 ? 'R' : 'L', L = LM[k]; if (c !== 'worn' || !isAff(k) || Math.abs(x) < 2.5 || z > 2.4) return null; const t = ss(L.top.y - 0.5, L.top.y - 0.1, y); return t > 0.02 ? [0.72, 0.26, 0.16, 0.75 * t] : null; });
    for (const [id, k] of [['right_temporal_bone', 'R'], ['left_temporal_bone', 'L']]) paint(id, (x, y, z, nx, ny) => { const L = LM[k]; if (c !== 'worn' || !isAff(k)) return null; const d = Math.hypot((x - L.top.x) / 0.8, (z - (L.top.z + 0.75)) / 0.75); const t = (1 - ss(0.6, 1, d)) * ss(-0.2, -0.6, ny) * ss(L.top.y - 0.55, L.top.y + 0.1, y) * (1 - ss(L.top.y + 0.4, L.top.y + 0.8, y)); return t > 0.03 ? [0.72, 0.26, 0.16, 0.7 * t] : null; });
    // grinding: worn, flattened biting edges (yellow dentin showing)
    paint('lower_teeth', (x, y, z, nx, ny) => { if (c !== 'grind') return null; const t = ss(0.2, 0.6, ny) * ss(-6.75, -6.3, y); return t > 0.05 ? [0.85, 0.6, 0.22, t] : null; });
    paint('upper_teeth', (x, y, z, nx, ny) => { if (c !== 'grind') return null; const t = ss(0.15, 0.55, -ny) * (1 - ss(-6.75, -6.35, y)); return t > 0.05 ? [0.85, 0.6, 0.22, t] : null; });
  }
  for (const id of ['mandible', 'lower_teeth']) { over[id].matrix.copy(jawM); over[id].matrixWorldNeedsUpdate = true; }
  guard.visible = state.guard;
  const t = performance.now();
  for (const sp of spots) {
    const on = state.cond === 'muscle';
    sp.mesh.visible = on; if (!on) continue;
    sp.mesh.position.copy(sp.p); const s = sp.r * (1 + 0.12 * Math.sin(t / 330 + (sp.what === 'ear' ? 1 : sp.what === 'teeth' ? 2 : 0)));
    sp.mesh.scale.set(s * 0.45, s * 0.6, s * 0.7);
  }
}

// ---------- side cut through the joint (2D drawing, the classic textbook view) ----------
const cutC = $('#cut-c'), cx2 = cutC.getContext('2d');
function cutSide() { return state.side === 'left' ? 'L' : 'R'; }
function drawCut(now) {
  const box = $('#cut'); if (box.hidden || !state.cut) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = box.clientWidth, Hh = box.clientHeight;
  if (cutC.width !== Math.round(W * dpr) || cutC.height !== Math.round(Hh * dpr)) { cutC.width = Math.round(W * dpr); cutC.height = Math.round(Hh * dpr); }
  const g = cx2; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
  g.fillStyle = '#241a1d'; g.fillRect(0, 0, W, Hh);
  const k = cutSide(), L = LM[k];
  // window in the side view: z from -0.9 to 3.9 cm (front to the right), y around the joint
  const z0 = -0.55, z1 = state.cond === 'stuck' ? 3.75 : 3.05, sc = W / (z1 - z0), yc = L.top.y - 0.55, top = 20;
  const X = (z) => (z - z0) * sc, Y = (y) => top + (L.top.y + 0.55 - y) * sc;
  const P2 = (v) => [X(v.z), Y(v.y)];
  // skull (temporal bone): everything above the socket and the bump
  g.beginPath(); g.moveTo(X(z0), Y(L.top.y + 2));
  for (let z = z0; z <= z1 + 0.01; z += 0.05) { let y = roof(z); if (z < 0.55) y = roof(0.55) - 0.25 * ss(0.55, 0.1, z) + 0.6 * ss(0.1, -0.9, z); g.lineTo(X(z), Y(y + ROOF_LIFT * ss(0.6, 1.1, z))); }
  g.lineTo(X(z1), Y(L.top.y + 2)); g.closePath();
  g.fillStyle = '#d9c9a5'; g.fill(); g.strokeStyle = '#8f7f60'; g.lineWidth = 1; g.stroke();
  // ear canal behind the joint
  g.beginPath(); g.ellipse(X(-0.2), Y(L.top.y - 0.75), 0.28 * sc, 0.32 * sc, 0, 0, Math.PI * 2); g.fillStyle = '#20262e'; g.fill(); g.strokeStyle = '#8f7f60'; g.stroke();
  // worn bump: rough red line on its back slope
  if (state.cond === 'worn' && isAff(k)) { g.beginPath(); for (let z = 1.75; z <= 2.7; z += 0.04) g.lineTo(X(z), Y(roof(z) + ROOF_LIFT) + Math.sin(z * 90) * 1.2); g.strokeStyle = '#d0452c'; g.lineWidth = 2.4; g.stroke(); g.lineWidth = 1; }
  // the jaw (condyle, neck, back of the ramus) in its pose
  const J = (y, z) => P2(V(L.H.x, y, z).applyMatrix4(jawM));
  const worn = state.cond === 'worn' && isAff(k);
  const outline = [];
  for (let a = -120; a <= 120; a += 6) { const b = a * D; let r = RIN; let y = L.H.y + r * Math.cos(b), z = L.H.z + r * Math.sin(b) * 1.0; if (worn && y > L.top.y - 0.16) y = L.top.y - 0.16 + (y - (L.top.y - 0.16)) * 0.3; if (worn && a > 30 && a < 80) { z += 0.16 * Math.exp(-(((a - 55) / 14) ** 2)); } outline.push([y, z]); }
  const jawPts = [[L.H.y - 3.2, L.H.z - 0.5], [L.H.y - 1.0, L.H.z - 0.3], [L.H.y - 0.55, L.H.z - 0.42], ...outline.slice(3, -3), [L.H.y - 0.5, L.H.z + 0.4], [L.H.y - 0.95, L.H.z + 0.3], [L.H.y - 1.6, L.H.z + 0.75], [L.H.y - 1.75, L.H.z + 1.6], [L.H.y - 0.9, L.H.z + 3.6], [L.H.y - 3.2, L.H.z + 3.6]];
  // sort by angle round the outline: back edge, head, front notch, coronoid side, down
  g.beginPath(); jawPts.forEach(([y, z], i) => { const [px, py] = J(y, z); if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.closePath();
  g.fillStyle = '#e6d8b8'; g.fill(); g.strokeStyle = '#8f7f60'; g.stroke();
  // lateral pterygoid: two red bands forward from the condyle neck and the disc's front
  const lp = (a, b, w) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = 'rgba(196,72,64,0.85)'; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); g.lineWidth = 1; };
  const dFront = P2(discWorld(k, B1 - 0.06, Math.PI / 2));
  lp(J(L.H.y - 0.55, L.H.z + 0.45), [X(z1) + 4, Y(L.top.y - 1.75)], 0.34 * sc);
  lp(dFront, [X(z1) + 4, Y(L.top.y - 0.85)], 0.2 * sc);
  // tissue behind the disc
  const rM = retro[k].material.color; const rcol = `rgb(${Math.round(rM.r * 255)},${Math.round(rM.g * 255)},${Math.round(rM.b * 255)})`;
  const dBack = P2(discWorld(k, B0 + 0.04, 0));
  const sup = P2(V(L.H.x, roof(L.top.z - 0.55) + ROOF_LIFT * 0.5 - 0.03, L.top.z - 0.6)), inf = J(L.H.y - 0.45, L.H.z - 0.48);
  g.beginPath(); g.moveTo(...dBack); g.quadraticCurveTo((dBack[0] + sup[0]) / 2, Math.min(dBack[1], sup[1]) - 2, ...sup); g.lineTo(sup[0] - 3, (sup[1] + inf[1]) / 2); g.lineTo(...inf); g.quadraticCurveTo((dBack[0] + inf[0]) / 2 + 3, (dBack[1] + inf[1]) / 2 + 3, ...dBack); g.closePath();
  g.fillStyle = rcol; g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1;
  // the disc (cut through its middle): outer and inner edge
    g.beginPath(); const N = 40;
  for (let i = 0; i <= N; i++) { const b = B0 + (B1 - B0) * i / N; const p = P2(discWorld(k, b, Math.PI / 2, undefined, 0)); if (i) g.lineTo(...p); else g.moveTo(...p); }
  for (let i = N; i >= 0; i--) { const b = B0 + (B1 - B0) * i / N; const p = P2(discWorld(k, b, -Math.PI / 2, undefined, 0)); g.lineTo(...p); }
  g.closePath(); g.fillStyle = '#9fc3dc'; g.fill(); g.strokeStyle = '#4f7896'; g.stroke();
  if (worn) { const p = P2(discWorld(k, 0.42, 0)); g.beginPath(); g.arc(p[0], p[1], 0.09 * sc, 0, Math.PI * 2); g.fillStyle = '#b0302a'; g.fill(); }
  // click / grating burst
  const ct = Math.abs(clickFx[k]), age = now - ct;
  if (state.cond === 'click' && ct && age < 900) {
    const [px, py] = P2(L.top.clone().add(condDelta(k, slide[k])).add(V(0, 0.15, 0.2))), a = 1 - age / 900;
    g.save(); g.globalAlpha = a; g.strokeStyle = '#ffd34d'; g.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; g.beginPath(); g.moveTo(px + Math.cos(an) * 8, py + Math.sin(an) * 8); g.lineTo(px + Math.cos(an) * (14 + 10 * (1 - a)), py + Math.sin(an) * (14 + 10 * (1 - a))); g.stroke(); }
    g.font = '700 14px system-ui, sans-serif'; g.fillStyle = '#ffd34d'; g.textAlign = 'center'; g.fillText(clickFx[k] > 0 ? 'CLICK' : 'click', px, py - 22); g.restore();
  }
  if (worn && Math.abs(state.open - lastOpen) > 0.0005) {
    const [px, py] = P2(L.top.clone().add(condDelta(k, slide[k])).add(V(0, 0.1, 0.25)));
    g.save(); g.fillStyle = '#ffb86b'; for (let i = 0; i < 7; i++) { g.globalAlpha = Math.random(); g.fillRect(px + (Math.random() - 0.5) * 18, py + (Math.random() - 0.5) * 10, 2, 2); } g.restore();
  }
  // labels
  g.font = '600 10.5px system-ui, sans-serif'; g.fillStyle = '#e8eef4'; g.textAlign = 'left';
  const lab = (t, x, y, c = '#e8eef4', al = 'left') => { g.fillStyle = c; g.textAlign = al; g.fillText(t, x, y); };
  lab('Skull', X(0.9), Y(L.top.y + 0.32), '#3a3226', 'center');
  lab('Ear canal', 4, Y(L.top.y - 1.22), '#cfd6de');
  const bx = X(2.35), by = Y(roof(2.35) + ROOF_LIFT + 0.22); lab('Bump', bx, by, '#3a3226', 'center');
  const dl = P2(discWorld(k, 0.4, -Math.PI / 2)); lab('Disc', dl[0], dl[1] + 17, '#1f5578', 'center');
  const cl = J(L.H.y - 0.7, L.H.z); lab('Jaw', cl[0], cl[1] + 14, '#3a3226', 'center');
  lab('Muscle', W - 6, Y(L.top.y - 1.35), '#f2a39b', 'right');
  // front / back
  g.font = '600 9.5px system-ui, sans-serif'; lab('◂ back', 6, Hh - 8, '#8fa0b2'); lab('front ▸', W - 6, Hh - 8, '#8fa0b2', 'right');
  if (k === 'L') { /* the left joint seen from the left: front is on the left; mirror the picture */ const img = g.getImageData(0, 0, cutC.width, cutC.height); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cutC.width, cutC.height); const tmp = document.createElement('canvas'); tmp.width = cutC.width; tmp.height = cutC.height; tmp.getContext('2d').putImageData(img, 0, 0); g.save(); g.translate(cutC.width, 0); g.scale(-1, 1); g.drawImage(tmp, 0, 0); g.restore(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.font = '600 9.5px system-ui, sans-serif'; g.fillStyle = 'rgba(11,15,20,1)'; g.fillRect(0, Hh - 20, W, 20); lab('◂ front', 6, Hh - 8, '#8fa0b2'); lab('back ▸', W - 6, Hh - 8, '#8fa0b2', 'right'); }
  void yc;
}

// ---------- status text ----------
function status() {
  const c = BY_ID[state.cond], o = state.effOpen ?? state.open, mm = Math.round(openingMM(jawM)), chin = chinShiftMM(jawM);
  const sideWord = (k) => (k === 'R' ? 'right' : 'left');
  const aff = ['R', 'L'].filter(isAff), affW = aff.length === 2 ? 'both sides' : `the ${sideWord(aff[0])}`;
  let t = '';
  const phase = o < SLIDE_FROM * 0.9 ? 'turn' : 'slide';
  switch (state.cond) {
    case 'healthy': t = o < 0.01 ? 'Teeth together. Each jaw ball (condyle) rests in its socket under the thick back part of its disc.' : phase === 'turn' ? '<b>Opening a little:</b> the jaw balls only turn in their sockets.' : '<b>Opening wide:</b> the jaw balls also slide forward and down onto the bump in front, carrying the disc. Its thin middle stays between the two bones.'; break;
    case 'muscle': t = '<b>The joint moves normally.</b> The pain is in the chewing muscles (red): the masseter in the cheek and the temporalis at the temple. Pain from tender knots can be felt at the temple, in front of the ear or in the back teeth (red spots).'; break;
    case 'arthralgia': t = `<b>The joint lining on ${affW} is irritated</b> (red glow). The bones and disc move normally, but moving the joint, especially opening wide or chewing hard food, hurts in front of the ear.`; break;
    case 'click': {
      const k = aff[0], r = disc[k].to;
      if (o < 0.01) t = `<b>Teeth together:</b> the disc on ${affW} has slipped in front of the jaw ball, which now sits on the sensitive tissue behind the disc (red).`;
      else if (!r) t = `<b>Opening:</b> the jaw ball slides forward to catch up with the disc in front of it. Until it does, the chin swings a little toward ${affW === 'both sides' ? 'one side' : `the ${sideWord(k)}`}.`;
      else t = `<b>Click!</b> Early in opening the jaw ball jumped back under the disc, and the jaw moves normally from here. Closing, the disc slips forward again just before the teeth meet: a second, softer click.`;
      break;
    }
    case 'lock': t = o > maxOpen() - 0.02 ? `<b>Stuck at about ${mm} mm.</b> On ${affW} the disc is bunched up in front of the jaw ball, so it can turn but not slide. ${aff.length === 1 ? `The chin swings toward the locked ${sideWord(aff[0])} side (${Math.abs(chin).toFixed(0)} mm).` : 'Both sides are blocked.'}` : `The disc on ${affW} sits in front of the jaw ball and does not pop back. Try opening fully.`; break;
    case 'worn': t = `<b>Worn joint on ${affW}:</b> the top of the jaw ball is flattened with a bony spur at its front, the disc is thin with a hole in its middle, and the worn surfaces (red-brown) grate as the jaw moves (crepitus).`; break;
    case 'stuck':
      if (reducing) t = '<b>Putting it back:</b> the clinician presses down on the back teeth to free the jaw ball below the bump, then guides the jaw back and up into its socket.';
      else if (dislocated) t = '<b>Stuck open:</b> both jaw balls have slid over the bump and are caught in front of it. The chewing muscles (red) tighten and hold them there, so the mouth cannot close.';
      else t = o > 0.9 ? '<b>Opening very wide:</b> the jaw balls reach the top of the bump. A little further and they can slip over it.' : 'Open the mouth very wide (as in a big yawn) to see how the jaw can get stuck open.';
      break;
    case 'grind': t = clench > 0.1 ? '<b>Clenching:</b> the chewing muscles squeeze the teeth together far harder and longer than chewing food needs.' : state.play ? '<b>Grinding:</b> the lower teeth rub side to side against the upper teeth, wearing their biting edges flat (yellow). Each jaw joint is pushed and pulled in turn.' : '<b>Teeth grinding and clenching:</b> press Play to see grinding, or Clench. The biting edges are worn flat (yellow) and the cheek muscles are bulky from overwork.'; break;
  }
  const lim = maxOpen() < 1 ? ' (limited)' : '';
  $('#open-o').textContent = `${mm} mm`;
  $('#status').innerHTML = `<p style="margin:0">${t}</p><p class="mm">Opening between the front teeth: <b>${mm} mm</b>${lim}. Typical healthy range ${NORMAL_MM[0]} to ${NORMAL_MM[1]} mm.${Math.abs(chin) >= 1.5 ? ` Chin ${Math.abs(chin).toFixed(0)} mm toward the ${chin > 0 ? 'left' : 'right'}.` : ''}</p>`;
}
function about() {
  const c = BY_ID[state.cond];
  const sec = (h, t) => (t ? `<h3>${h}</h3><p>${t}</p>` : '');
  const doc = !PATIENT && c.doctor ? `<p class="jw-doc"><b>For clinicians:</b> DC/TMD: ${c.doctor.dc}. ICD-10-CM: ${c.doctor.icd}. <span class="small">'?' = not checked by a coder.</span></p>` : '';
  $('#about').innerHTML = `<h2 class="jw-h">${c.label}</h2><p class="lead">${c.lead}</p>${sec('What happens', c.what)}${sec('What you may feel', c.feel)}${sec('Why it happens', c.why)}${sec('What helps', c.help)}${c.soon ? `<p class="jw-soon">${c.soon}</p>` : ''}${doc}`;
}

// ---------- views ----------
let fly = null;
function flyTo(target, dir, dist, ms = 700) { fly = { t0: performance.now(), ms, p0: camera.position.clone(), q0: controls.target.clone(), p1: target.clone().addScaledVector(dir.clone().normalize(), dist), q1: target.clone() }; schedule(); }
function stepFly(now) { if (!fly) return; const k = ss(0, 1, (now - fly.t0) / fly.ms); camera.position.lerpVectors(fly.p0, fly.p1, k); controls.target.lerpVectors(fly.q0, fly.q1, k); if (k >= 1) fly = null; }
const fitDist = (h) => h / (2 * Math.tan((camera.fov * D) / 2)) / Math.min(1, camera.aspect * 1.1);
function viewSide() { return state.side === 'left' ? 1 : -1; }
function setView(v, ms = 700) {
  state.view = v; $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  const s = viewSide(), L = LM[s < 0 ? 'R' : 'L'];
  if (v === 'joint') flyTo(L.H.clone().add(V(0, -0.25, 0.9)), V(s, 0.1, 0.16), fitDist(5.4), ms);
  else if (v === 'side') flyTo(V(s * 1, -3.8, 3.6), V(s, 0.08, 0.22), fitDist(16), ms);
  else if (v === 'front') flyTo(V(0, -4.2, 4), V(0, 0.04, 1), fitDist(17), ms);
  else if (v === 'teeth') flyTo(V(0, -6.4, 8.5), V(0, -0.22, 1), fitDist(7.5), ms);
  applyVisibility(); saveHash();
}
function glass(m, on, op = 0.22) { if (m.transparent === on && (!on || m.opacity === op)) return; m.alphaHash = !on; m.transparent = on; m.opacity = on ? op : 1; m.depthWrite = !on; m.needsUpdate = true; }
function applyVisibility() {
  for (const st of strands) st.mesh.visible = state.muscles && (st.grp !== 'pterygoid' || true);
  const see = state.glass && state.view === 'joint';
  for (const id of ['c1', 'c2', 'hyoid']) meshes[id].visible = state.view !== 'joint';
  const sideIds = (k) => (k === 'R' ? ['right_temporal_bone', 'right_zygomatic_bone'] : ['left_temporal_bone', 'left_zygomatic_bone']);
  for (const k of ['R', 'L']) for (const id of sideIds(k)) glass(meshes[id].material, see && (state.side === 'both' || (state.side === 'left') === (k === 'L')));
  // in the joint close-up the cheek muscle hides the joint: fade it
  for (const st of strands) if (st.grp !== 'pterygoid') st.mesh.visible = state.muscles && state.view !== 'joint';
  $('#cut').hidden = !state.cut; $('#cut-side').textContent = cutSide() === 'R' ? 'right' : 'left';
  schedule();
}

// ---------- controls ----------
function condUI() {
  const c = state.cond;
  $('#cond').value = c;
  const bil = BILATERAL[c];
  $$('[data-side]').forEach((b) => { b.classList.toggle('on', b.dataset.side === state.side); b.disabled = !!bil && b.dataset.side !== 'both' && c !== 'healthy' ? false : false; });
  $('.jw-side .jw-q').textContent = bil ? 'Joint shown:' : 'Side:';
  $('[data-side="both"]').hidden = !!bil || c === 'healthy';
  if ((bil || c === 'healthy') && state.side === 'both') state.side = 'right';
  $('#open').max = String(c === 'stuck' ? 1.2 : 1);
  $('#clench').hidden = c !== 'grind'; $('#reduce').hidden = c !== 'stuck';
  $('#play').textContent = c === 'grind' ? 'Play: grind teeth' : c === 'stuck' ? 'Play: big yawn' : 'Play: open and close';
  $('#t-guard').hidden = c !== 'grind';
  if (c !== 'grind' && state.guard) { state.guard = false; $('#t-guard').setAttribute('aria-pressed', 'false'); }
  about();
}
function setCond(c) {
  if (!BY_ID[c]) return; state.cond = c; dislocated = false; reducing = null; grind = 0; clench = 0;
  for (const k of ['R', 'L']) { disc[k].r = disc[k].to = c === 'click' || c === 'lock' ? (isAff(k) ? 0 : 1) : 1; }
  stopPlay(); condUI(); setOpen(c === 'lock' ? 0.62 : state.open); applyVisibility(); pose(); saveHash();
}
function setSide(s) { state.side = s; for (const k of ['R', 'L']) { const d = (state.cond === 'click' || state.cond === 'lock') && isAff(k) ? 0 : 1; disc[k].r = disc[k].to = d; } condUI(); applyVisibility(); setView(state.view); pose(); saveHash(); }
let limitToast = 0;
function setOpen(v, user = false) {
  let o = clamp(+v, 0, +$('#open').max);
  const mx = maxOpen();
  if (o > mx) { o = mx; if (user && performance.now() - limitToast > 2500) { limitToast = performance.now(); toast(state.cond === 'lock' ? 'It will not open further: the disc blocks the jaw joint' : 'The worn, stiff joint will not open further'); } }
  if (state.cond === 'stuck') { if (o > DISLOC_OPEN) dislocated = true; if (dislocated && !reducing && o < DISLOC_OPEN + 0.02) { o = DISLOC_OPEN + 0.02; if (user && performance.now() - limitToast > 2500) { limitToast = performance.now(); toast('Stuck open: tap "Put it back (clinician)"'); } } }
  state.open = o; $('#open').value = String(o); pose(); saveHash();
}
$('#open').addEventListener('input', (e) => { stopPlay(); setOpen(e.target.value, true); });
$('#cond').innerHTML = CONDITIONS.map((c) => `<option value="${c.id}">${c.label}</option>`).join('');
$('#cond').addEventListener('change', (e) => setCond(e.target.value));
$$('[data-side]').forEach((b) => b.addEventListener('click', () => setSide(b.dataset.side)));
function stopPlay() { if (!state.play) return; state.play = false; grind = 0; $('#play').setAttribute('aria-pressed', 'false'); }
$('#play').addEventListener('click', () => {
  if (state.play) { stopPlay(); pose(); return; }
  if (state.cond === 'stuck' && dislocated) { toast('Stuck open: put it back first'); return; }
  state.play = true; $('#play').setAttribute('aria-pressed', 'true'); state.playT0 = performance.now(); schedule();
});
$('#close-btn').addEventListener('click', () => { stopPlay(); if (state.cond === 'stuck' && dislocated) { toast('It will not close: the jaw balls are caught in front of the bump'); return; } animateOpen(0); });
$('#clench').addEventListener('click', () => { clenchT0 = performance.now(); if (state.open > 0.02) animateOpen(0); schedule(); });
$('#reduce').addEventListener('click', () => { if (!dislocated) { toast('The jaw is not stuck: open it very wide first'); return; } stopPlay(); reducing = { t: 0, t0: performance.now(), o0: state.open }; schedule(); });
let openAnim = null;
function animateOpen(to) { openAnim = { t0: performance.now(), from: state.open, to }; schedule(); }
$$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
const TOG = { 't-cut': 'cut', 't-muscles': 'muscles', 't-glass': 'glass', 't-labels': 'labels', 't-guard': 'guard' };
for (const [id, k] of Object.entries(TOG)) $(`#${id}`).addEventListener('click', () => { state[k] = !state[k]; $(`#${id}`).setAttribute('aria-pressed', String(state[k])); applyVisibility(); pose(); saveHash(); });
function setTab(t) { state.tab = t; $$('[role="tab"]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t))); $$('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== t; }); $('#panel').classList.remove('folded'); $('#fold').setAttribute('aria-expanded', 'true'); }
$$('[role="tab"]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
$('#fold').addEventListener('click', () => { const f = $('#panel').classList.toggle('folded'); $('#fold').setAttribute('aria-expanded', String(!f)); $('#fold').textContent = f ? '▴' : '▾'; });
$('#share').addEventListener('click', async () => { saveHash(true); try { await navigator.clipboard.writeText(location.href); toast('Link copied: it opens this condition and opening'); } catch { toast('Copy the address bar to share this view'); } });
$('#snap').addEventListener('click', () => { render(); canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `jaw-${state.cond}-${Math.round(openingMM(jawM))}mm.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); });
let toastT = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2600); }

// ---------- labels ----------
const labelEl = $('#labels');
const LBL = ['Disc', 'Jaw ball (condyle)', 'Bump (eminence)', 'Masseter', 'Temporalis', 'Lateral pterygoid', 'Tissue behind the disc', 'Click', 'Pain felt here', 'Pain felt here', 'Pain felt here', 'Worn teeth'];
labelEl.innerHTML = LBL.map((t) => `<span class="lb">${t}</span>`).join('');
const lbEls = [...labelEl.children];
const viewsEl = document.querySelector('.mv-views');
function placeLabels(now) {
  const W = canvas.clientWidth, H = canvas.clientHeight, topLimit = viewsEl.getBoundingClientRect().bottom + 4, IR = state.cut ? $('#cut').getBoundingClientRect() : { left: -1e4, right: -1e4, top: 0, bottom: 0 }, PR = $('#panel').getBoundingClientRect();
  const at = (p, el, on = true) => {
    if (!on || !state.labels || !p) { el.style.display = 'none'; return; }
    const q = p.clone().project(camera); if (q.z > 1 || Math.abs(q.x) > 1.05 || Math.abs(q.y) > 1.05) { el.style.display = 'none'; return; }
    const x = (q.x + 1) * W / 2, y = (1 - q.y) * H / 2;
    const inR = (R) => x > R.left - 30 && x < R.right + 30 && y > R.top - 10 && y < R.bottom + 10;
    if (y < topLimit || inR(IR) || inR(PR)) { el.style.display = 'none'; return; }
    el.style.display = ''; el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  };
  const k = viewSide() < 0 ? 'R' : 'L', L = LM[k], s = SIDE[k], v = state.view, close = v === 'joint' || v === 'side';
  const out = (p, d) => p.clone().add(V(s * d, 0, 0));
  at(out(discWorld(k, 0.4, 0, undefined, 0), 1.2).add(V(0, 0.35, 0)), lbEls[0], v === 'joint');
  at(out(V(L.H.x, L.H.y - 0.55, L.H.z - 0.2).applyMatrix4(jawM), 1.0), lbEls[1], v === 'joint');
  at(out(V(L.top.x, roof(L.top.z + 0.85) + 0.15, L.top.z + 0.85), 1.1), lbEls[2], v === 'joint');
  at(V(s * 6.4, -6.0, 4.0).applyMatrix4(jawM), lbEls[3], state.muscles && close && v !== 'joint');
  at(V(s * 7.3, 3.2, 1.2), lbEls[4], state.muscles && close);
  at(out(V(s * 3.2, -2.8, 3.1), 2.6), lbEls[5], state.muscles && v === 'joint');
  at(out(V(L.H.x, roof(L.top.z - 0.5) - 0.3, L.top.z - 0.55), 1.0), lbEls[6], v === 'joint');
  const age = now - Math.abs(clickFx[k]);
  lbEls[7].className = 'lb click'; lbEls[7].textContent = clickFx[k] > 0 ? 'Click!' : 'click';
  at(out(L.top.clone().add(condDelta(k, slide[k])).add(V(0, 0.6, 0.2)), 0.4), lbEls[7], state.cond === 'click' && isAff(k) && clickFx[k] && age < 900);
  const sp = spots.filter((x) => x.k === k);
  sp.forEach((x, i) => { lbEls[8 + i].className = 'lb pain'; at(x.p.clone().add(V(s * 0.6, 0.9, 0)), lbEls[8 + i], state.cond === 'muscle' && (v === 'side' || (v === 'front' && i < 2))); });
  lbEls[11].className = 'lb wear';
  at(V(0, -6.3, 10.6), lbEls[11], state.cond === 'grind' && (v === 'teeth' || v === 'front'));
}

// ---------- share state in the address (#…) ----------
let hashT = 0;
function saveHash(now) {
  const f = () => {
    const q = new URLSearchParams();
    if (state.cond !== 'healthy') q.set('c', state.cond);
    if (state.side !== 'right') q.set('s', state.side);
    q.set('o', state.open.toFixed(2));
    if (state.view !== 'joint') q.set('v', state.view);
    if (!state.muscles) q.set('mu', '0'); if (!state.glass) q.set('g', '0'); if (!state.labels) q.set('lab', '0'); if (!state.cut) q.set('cut', '0'); if (state.guard) q.set('guard', '1');
    history.replaceState(null, '', `${location.search}#${q}`);
  };
  clearTimeout(hashT); if (now) f(); else hashT = setTimeout(f, 250);
}
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (BY_ID[q.get('c')]) state.cond = q.get('c');
  if (['right', 'left', 'both'].includes(q.get('s'))) state.side = q.get('s');
  if (q.has('o')) state.open = clamp(+q.get('o') || 0, 0, 1.2);
  if (['joint', 'side', 'front', 'teeth'].includes(q.get('v'))) state.view = q.get('v');
  state.muscles = q.get('mu') !== '0'; state.glass = q.get('g') !== '0'; state.labels = q.get('lab') !== '0'; state.cut = q.get('cut') !== '0'; state.guard = q.get('guard') === '1';
  if (q.get('play') === '1') state.play = true;
  if (q.get('tab') === 'about') state.tab = 'about';
}

// ---------- layout and render loop ----------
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
function render() { renderer.render(scene, camera); }
function frame(now) {
  raf = 0; let busy = false;
  if (!discObj.R) { render(); return; }
  if (state.play) {
    const t = (now - state.playT0) / 1000; busy = true;
    if (state.cond === 'grind') { grind = Math.sin(t * 2.4); state.open = 0.035; $('#open').value = String(state.open); pose(now); }
    else if (state.cond === 'stuck') { const o = Math.min(1.15, 1.15 * ss(0, 2.2, t)); setOpen(o); if (t > 2.4) stopPlay(); }
    else { const mx = maxOpen(); setOpen(mx * 0.5 * (1 - Math.cos(t * 1.25))); }
  }
  if (openAnim) { const k = ss(0, 1, (now - openAnim.t0) / 600); setOpen(lerp(openAnim.from, openAnim.to, k)); if (k >= 1) openAnim = null; busy = true; }
  if (reducing) {
    reducing.t = clamp((now - reducing.t0) / 2600, 0, 1); pose(now); busy = true;
    if (reducing.t >= 1) { reducing = null; dislocated = false; state.open = 0; $('#open').value = '0'; pose(now); saveHash(); }
  }
  // clench pulse (grinding page): 1.6 s squeeze
  const ca = (now - clenchT0) / 1000; const cl = ca < 1.6 ? Math.sin(Math.PI * ca / 1.6) : 0;
  if (Math.abs(cl - clench) > 1e-3) { clench = cl; pose(now); busy = true; }
  // the disc's snap back on (or off) the condyle
  const dt = Math.min(100, now - (frame.t || now)); frame.t = now;
  for (const k of ['R', 'L']) { const d = disc[k]; if (Math.abs(d.r - d.to) > 1e-3) { d.r += (d.to - d.r) * (1 - Math.exp(-dt / 45)); if (Math.abs(d.r - d.to) < 0.01) d.r = d.to; pose(now); busy = true; } }
  if (state.cond === 'muscle' || state.cond === 'arthralgia' || state.cond === 'worn' || (state.cond === 'stuck' && dislocated)) { pose(now); busy = true; }
  if ((clickFx.R || clickFx.L) && now - Math.max(Math.abs(clickFx.R), Math.abs(clickFx.L)) < 950) busy = true;
  stepFly(now);
  const moving = controls.update();
  render(); placeLabels(now); drawCut(now); lastOpen = state.open;
  if (fly || busy || moving) schedule();
}
controls.addEventListener('change', schedule);

// ---------- start ----------
(async () => {
  try {
    const data = await load();
    build(data);
    readHash();
    for (const [id, k] of Object.entries(TOG)) $(`#${id}`).setAttribute('aria-pressed', String(state[k]));
    const o0 = state.open, play = state.play;
    state.play = false; setCond(state.cond);
    if (state.cond === 'stuck' && o0 > DISLOC_OPEN) dislocated = true;
    setOpen(o0); state.play = play; $('#play').setAttribute('aria-pressed', String(play)); state.playT0 = performance.now();
    setTab(state.tab);
    layout();
    const s = viewSide(); camera.position.copy(LM.R.H).add(V(s * 10, 1, 3)); controls.target.copy(LM.R.H);
    setView(state.view, 1);
    $('#loading').classList.add('done');
    initEmbed({ name: 'jaw', getState: () => ({ cond: state.cond, side: state.side, open: state.open, openMM: Math.round(openingMM(jawM)) }), commands: { setCondition: (d) => setCond(d.cond), setOpen: (d) => setOpen(d.open) } });
    window.__jaw = { state, setCond, setOpen, setSide, setView, LM, jawM, discM, openingMM: () => openingMM(jawM), chinShiftMM: () => chinShiftMM(jawM), camera, controls, meshes, render, disc, slide, get dislocated() { return dislocated; } };
    window.__ready = { ok: true };
    schedule();
  } catch (err) {
    console.error(err); $('#loading').textContent = 'Could not load the jaw. Please reload the page.';
  }
})();

mountChat({
  extraContext: () => [`Jaw Joint (TMJ) page: condition "${BY_ID[state.cond].label}", side ${state.side}, mouth open about ${Math.round(openingMM(jawM))} mm. ${$('#status').textContent.replace(/\s+/g, ' ').trim()}`],
  suggestions: () => ['Explain this jaw problem to a patient in simple words.', 'Which jaw exercises help TMJ pain?', 'When should someone with jaw pain see a doctor urgently?'],
});
