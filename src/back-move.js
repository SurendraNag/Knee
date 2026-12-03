// Back Pain and Sciatica page (back-move.html): cause and effect for low back pain and sciatica, built on the Spine
// Movement page (src/spine-move.js): the same spine chain (rigid vertebrae turning about a point in the back half of
// the disc below, discs, cord and roots following by linear blend skinning), now standing on a pelvis that
// tips forward and back about the hip joints, with both legs, the hamstrings, the buttock muscles, the hip flexors and
// the back and belly muscles.
// Pick weak muscles (core, buttocks), tight muscles (hamstrings, hip flexors), how you bend (rounded back or from the
// hips) and whether you lift a heavy box, then bend forward or lean back:
// - bending forward: the pelvis tips by what the hamstrings allow; the low back makes up the rest, and a weak core lets
//   the lowest two levels take more of it. The back of each low back disc is stretched (red) and its soft centre is
//   squeezed backward. Beyond a healthy back's range, each bend wears the back of the outer ring: small tears, then a
//   bulge that grows toward the right-hand nerve root (L4-L5 -> L5, L5-S1 -> S1).
// - leaning back: the small joints at the back (facet joints) press together (red); tight hip flexors and weak buttock
//   muscles tip the pelvis forward and arch the low back more, so they press harder. Beyond a healthy back's range, each
//   lean wears them; worn joints grow bone spurs that narrow the opening where the L5 root leaves (L5-S1), and leaning
//   back and to that side pinches it.
// - a root that is pressed or pinched lights up, with the sciatic nerve and the branch it feeds down the right leg.
// Everything is simplified to explain, not measured; the numbers below are for doctor review.
// Data: public/back-move/ (scripts/build-back-move.mjs). Frame: cm, origin in front of L5, +X toward the body's left,
// +Y up, +Z front. Leg meshes (leg_*) are the right leg moved by manifest.legOffset; the left leg is a mirror copy.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { makeMaterials } from './materials.js';
import { fade } from './spine-structures.js';
import { APP_VERSION } from './version.js';
import { initEmbed } from './embed.js';
import { tapStart, isTap, fingerPick, lockPageZoom } from './touch.js';
import { mountChat } from './chat.js';
lockPageZoom();
import './style.css';
import './spine-move.css';
import './back-move.css';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const D = Math.PI / 180;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
$('#version').textContent = `v${APP_VERSION}`;

// ---------- the spine as a chain, from the sacrum (moves with the pelvis) up to C1 (as on the Spine Movement page) ----------
const V = ['sacrum', 'l5', 'l4', 'l3', 'l2', 'l1', ...[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => `t${n}`), ...[7, 6, 5, 4, 3, 2, 1].map((n) => `c${n}`)];
const NAME = (v) => (v === 'sacrum' ? 'Sacrum' : v.toUpperCase());
const S1 = (v) => (v === 'sacrum' ? 's1' : v);
const SEGS = V.slice(0, -1).map((lo, k) => {
  const up = V[k + 1];
  const disc = up === 'c1' ? null : `disc_${up}_${S1(lo)}`;
  return { k, lo, up, disc, label: `${NAME(up)}-${lo === 'sacrum' ? 'S1' : NAME(lo)}`, region: up[0] === 'c' ? 'neck' : up[0] === 't' ? 'mid' : 'low' };
});
const ROM = {
  'C1-C2': [15, 2, 38], 'C2-C3': [10, 10, 3], 'C3-C4': [15, 11, 7], 'C4-C5': [20, 11, 7], 'C5-C6': [20, 8, 7], 'C6-C7': [17, 7, 6], 'C7-T1': [9, 4, 2],
  'T1-T2': [4, 5, 9], 'T2-T3': [4, 6, 8], 'T3-T4': [4, 5, 8], 'T4-T5': [4, 6, 8], 'T5-T6': [5, 6, 8], 'T6-T7': [5, 6, 7], 'T7-T8': [6, 6, 6],
  'T8-T9': [6, 6, 6], 'T9-T10': [6, 6, 4], 'T10-T11': [9, 7, 2], 'T11-T12': [12, 8, 2], 'T12-L1': [12, 8, 2],
  'L1-L2': [12, 6, 2], 'L2-L3': [14, 6, 2], 'L3-L4': [15, 8, 2], 'L4-L5': [16, 6, 2], 'L5-S1': [17, 3, 1],
};
const FLEX_SHARE = { neck: 0.45, mid: 0.55, low: 0.65 };
const LIVE = { lat: 0.55, rot: 0.7 };
const LOWK = [0, 1, 2, 3, 4]; // L5-S1, L4-L5, L3-L4, L2-L3, L1-L2

// ---------- the cause-and-effect model (simplified; for doctor review) ----------
const MODEL = {
  // bending forward to touch the toes, knees straight: how far the pelvis would tip at the hips (degrees) and what share
  // of its forward range each part of the spine uses
  round: { hip: 60, low: 0.85, mid: 0.8, neck: 0.6 },
  hips: { hip: 85, low: 0.35, mid: 0.3, neck: 0.25 },
  HAM_LIMIT: 32,          // tight hamstrings stop the pelvis tipping past this (degrees); healthy ones allow about 90
  HAM_HEALTHY: 90,
  MAKE_UP: 0.6,           // share of the missing hip bend that the low back makes up (the rest: the hands stop higher)
  CORE: [1.4, 1.4, 0.8, 0.8, 0.8], // weak core: the lowest two levels take more of the low back's bend, the others less
  LOAD: 1.8,              // lifting a heavy box: strain on the back of the discs and on the facet joints, times this
  TILT: 6,                // tight hip flexors, and weak buttock muscles, each tip the pelvis forward this much when standing (degrees)
  LORD: [0.3, 0.25, 0.2, 0.15, 0.1], // and the low back arches by the same amount to stay upright, shared out like this
  BACK_HIP: 12,           // leaning back: the pelvis tips back this much
  BACK_LOW: 0.9,          // and the low back uses this share of its backward range
  // wear per bend or lean beyond a healthy back's range: K * ((strain - 1) / 0.2) ^ 1.5, strain 1 = end of the normal range
  WEAR_K: 0.0015,
  BULGE_AT: [0.45, 1],    // disc wear over which the back of the ring gives way and the disc bulges (to 'BULGE_MAX')
  BULGE_MAX: 0.55,        // how far it bulges, in the Spine Movement page's units (0.5 just touches the nerve)
  START_BULGE: 0.42,      // 'Start with a disc bulge': L4-L5, not touching when standing, touching when bending forward
  SPUR_AT: [0.5, 1],      // facet wear over which bone spurs grow
};
const BULGE_DIR = -(Math.PI - 0.55); // back and to the right (paracentral): the traversing root, on the right
const SIDE = -1;                     // the right side (-X): the near side in the Side view

// ---------- renderer / scene ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32;
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 900);
const rig = new THREE.Group(); camera.add(rig); scene.add(camera);
const key = new THREE.DirectionalLight(0xfff1e0, 2.0); key.position.set(-12, 14, 10); rig.add(key); rig.add(key.target);
const fill = new THREE.DirectionalLight(0xdbe8ff, 0.5); fill.position.set(14, 2, 8); rig.add(fill); rig.add(fill.target);
const rimL = new THREE.DirectionalLight(0xcfe0ff, 1.5); rimL.position.set(4, 10, -16); rig.add(rimL); rig.add(rimL.target);
for (const l of [key, fill, rimL]) l.target.position.set(0, 0, -60);
scene.add(new THREE.HemisphereLight(0x9fb4cc, 0x2a2018, 0.25));
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 5; controls.maxDistance = 480;
controls.screenSpacePanning = true; controls.zoomToCursor = true;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

// ---------- state ----------
const CAUSES = ['weakCore', 'weakGlute', 'tightHam', 'tightHip', 'load', 'discStart', 'narrow'];
const state = { bend: 0, lean: 0, style: 'round', weakCore: false, weakGlute: false, tightHam: false, tightHip: false, load: false, discStart: false, narrow: false,
  play: null, playT0: 0, move: 'f', muscles: true, allMus: false, nerves: true, legs: true, xray: false, labels: true, tab: 'cause' };
const herni = {};
const meshes = {};
const M = V.map(() => new THREE.Matrix4());
let segAngles = SEGS.map(() => ({ flex: 0, lat: 0, rot: 0 }));
let tilt = 0;
// wear: per low back level (index as LOWK), the back of the disc ring and the facet joints on each side (0 right, 1 left)
const wear = { disc: [0, 0, 0, 0, 0], facet: LOWK.map(() => [0, 0]), nf: 0, nb: 0 };

// ---------- load ----------
let legOffset = [0, 0, 0];
async function load() {
  const base = import.meta.env.BASE_URL;
  const [man, data] = await Promise.all([fetch(`${base}back-move/manifest.json`).then((r) => r.json()), fetch(`${base}back-move/anatomy.dat`).then((r) => r.arrayBuffer())]);
  legOffset = man.legOffset || [0, 0, 0];
  let bin = data; const u8 = new Uint8Array(data, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) bin = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const unplanar = (off, n, T) => { const w = T.BYTES_PER_ELEMENT, src = new Uint8Array(bin, off, n * w), out = new T(n), dst = new Uint8Array(out.buffer); for (let b = 0; b < w; b++) { const o = b * n; for (let i = 0; i < n; i++) dst[i * w + b] = src[o + i]; } return out; };
  const out = {};
  for (const m of man.meshes) {
    const n = m.count, leg = m.id.startsWith('leg_');
    const q = unplanar(m.pos, n * 3, Uint16Array); for (let i = 3; i < q.length; i++) q[i] += q[i - 3];
    const qn = new Int8Array(bin, m.nrm, n * 3), ao = new Uint8Array(bin, m.ao, n), tint = m.tint !== undefined ? new Uint8Array(bin, m.tint, n) : null;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) { pos[i * 3 + a] = m.min[a] + (q[i * 3 + a] / 65535) * (m.max[a] - m.min[a]) + (leg ? legOffset[a] : 0); nrm[i * 3 + a] = qn[i * 3 + a] / 127; }
      const f = leg ? 1 : fade(pos[i * 3], pos[i * 3 + 1]); const o = (ao[i] / 255) * (0.15 + 0.85 * f);
      if (tint) { const k = tint[i] / 255; col[i * 4] = o * (0.58 + 0.36 * k); col[i * 4 + 1] = o * (0.13 + 0.77 * k); col[i * 4 + 2] = o * (0.11 + 0.75 * k); }
      else col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = o;
      col[i * 4 + 3] = ss(0, 0.45, f);
      // the back muscles: only their low back part (the page is about the low back)
      if (m.id === 'deep_back_muscles' || m.id === 'erector_spinae') col[i * 4 + 3] *= 1 - ss(12, 18, pos[i * 3 + 1]);
    }
    let uv = null;
    if (m.uv !== undefined) { const uq = unplanar(m.uv, n * 2, Uint16Array); uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) { const a = i & 1; uv[i] = m.uvMin[a] + (uq[i] / 65535) * (m.uvMax[a] - m.uvMin[a]); } }
    const zz = unplanar(m.idx, m.icount, Uint32Array), idx = new Uint32Array(m.icount); let p = 0;
    for (let k = 0; k < m.icount; k++) { const z = zz[k]; p += (z >>> 1) ^ -(z & 1); idx[k] = p; }
    out[m.id] = { pos, nrm, col, uv, idx };
  }
  return out;
}
function geom({ pos, nrm, col, uv, idx }, bvh = true) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(pos.length / 3 < 65536 ? Uint16Array.from(idx) : idx, 1));
  g.computeBoundingSphere(); if (bvh) g.computeBoundsTree();
  return g;
}
// the left leg: the right leg mirrored across the middle (x -> -x), with the triangles turned so they still face out
function mirror(d) {
  const pos = Float32Array.from(d.pos), nrm = Float32Array.from(d.nrm), idx = Uint32Array.from(d.idx);
  for (let i = 0; i < pos.length; i += 3) { pos[i] = -pos[i]; nrm[i] = -nrm[i]; }
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = a; }
  return { pos, nrm, col: Float32Array.from(d.col), uv: d.uv, idx };
}
function splitTailbone(d, yCut = -10.8) {
  const P = d.pos, I = d.idx, a = [], b = [];
  for (let t = 0; t < I.length; t += 3) { const y = (P[I[t] * 3 + 1] + P[I[t + 1] * 3 + 1] + P[I[t + 2] * 3 + 1]) / 3; (y < yCut ? b : a).push(I[t], I[t + 1], I[t + 2]); }
  const pack = (list) => {
    const map = new Map(), pos = [], nrm = [], col = [], idx = [];
    for (const v of list) { if (!map.has(v)) { map.set(v, pos.length / 3); for (let k = 0; k < 3; k++) { pos.push(P[v * 3 + k]); nrm.push(d.nrm[v * 3 + k]); } for (let k = 0; k < 4; k++) col.push(d.col[v * 4 + k]); } idx.push(map.get(v)); }
    return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), col: Float32Array.from(col), uv: null, idx: Uint32Array.from(idx) };
  };
  return [pack(a), pack(b)];
}

// ---------- local frames of the discs (as on the Spine Movement page) ----------
function pcaNormal(P) {
  const c = [0, 0, 0], n = P.length / 3; for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) c[a] += P[i + a] / n;
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < P.length; i += 3) { const d = [P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2]]; for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) C[r][s] += d[r] * d[s]; }
  const tr = C[0][0] + C[1][1] + C[2][2]; let v = [0.1, 1, 0.2];
  for (let it = 0; it < 200; it++) { const w = [0, 1, 2].map((r) => tr * v[r] - (C[r][0] * v[0] + C[r][1] * v[1] + C[r][2] * v[2])); const l = Math.hypot(...w); v = w.map((x) => x / l); }
  const nv = new THREE.Vector3(...v); if (nv.y < 0) nv.negate();
  return { c: new THREE.Vector3(...c), n: nv };
}
const DISC = {};
const NB = 72;
function discFrame(id, P) {
  const { c, n } = pcaNormal(P);
  const f = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), s = new THREE.Vector3().crossVectors(n, f).normalize();
  const cnt = P.length / 3, A = new Float32Array(cnt), Rr = new Float32Array(cnt), Tt = new Float32Array(cnt), R = new Float32Array(NB);
  const d = new THREE.Vector3();
  for (let i = 0; i < cnt; i++) { d.set(P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z); const x = d.dot(f), y = d.dot(s); A[i] = Math.atan2(y, x); Rr[i] = Math.hypot(x, y); Tt[i] = d.dot(n); const b = ((Math.round((A[i] / (2 * Math.PI)) * NB) % NB) + NB) % NB; R[b] = Math.max(R[b], Rr[i]); }
  for (let k = 0; k < NB; k++) if (!R[k]) R[k] = Math.max(R[(k + NB - 1) % NB], R[(k + 1) % NB]);
  for (let it = 0; it < 3; it++) { const o = R.slice(); for (let k = 0; k < NB; k++) R[k] = 0.25 * o[(k + NB - 1) % NB] + 0.5 * o[k] + 0.25 * o[(k + 1) % NB]; }
  let hh = 0; const rmin = Math.min(...R); for (let i = 0; i < cnt; i++) if (Rr[i] < rmin * 0.6) hh = Math.max(hh, Math.abs(Tt[i]));
  const rAt = (a) => { const x = ((a / (2 * Math.PI)) * NB + NB) % NB, k = Math.floor(x) % NB, u = x - Math.floor(x); return R[k] * (1 - u) + R[(k + 1) % NB] * u; };
  DISC[id] = { c, n, f, s, R, rAt, hh: Math.max(hh, 0.2), A, Rr, Tt, rMean: R.reduce((a, b) => a + b, 0) / NB };
}

// ---------- build the scene ----------
let nodes = [], pivots = [], axes = [], skinned = [], rootComps = [], travComps = [], nucleus = {};
const hip = new THREE.Vector3(); // the line through both hip joints: y and z (the pelvis tips about it)
const mats = makeMaterials();
const pickable = [];
const MUS = { // muscle id -> group and colour role
  deep_back_muscles: 'core', erector_spinae: 'back', psoas: 'hipflex', iliacus: 'hipflex',
  leg_gluteus_maximus: 'glute', leg_gluteus_medius: 'glute', leg_semitendinosus: 'ham', leg_semimembranosus: 'ham', leg_biceps_femoris: 'ham',
};
const LEG_BONES = ['femur', 'patella', 'tibia', 'fibula', 'talus', 'calcaneus', 'navicular', 'cuboid', 'cuneiforms', 'metatarsal_1', 'metatarsal_2', 'metatarsal_3', 'metatarsal_4', 'metatarsal_5', 'toe_bones'];
const LEG_NERVES = ['sciatic_nerve', 'tibial_nerve', 'common_fibular_nerve'];
function addMesh(id, data, kind, extra = {}) {
  const mat = mats[kind](); if (kind === 'nerve') mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geom(data, extra.bvh !== false), mat); mesh.name = id; mesh.userData = { id, kind, ...extra }; meshes[id] = mesh; scene.add(mesh); return mesh;
}
// sphere through the top of the thigh bone's head: the hip joint's centre
function hipCentre(P) {
  let ymax = -1e9; for (let i = 1; i < P.length; i += 3) ymax = Math.max(ymax, P[i]);
  let xTop = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > ymax - 0.05) xTop = P[i];
  const pts = []; for (let i = 0; i < P.length; i += 3) if (P[i + 1] > ymax - 3 && Math.abs(P[i] - xTop) < 2.6) pts.push([P[i], P[i + 1], P[i + 2]]);
  // least squares: x² + y² + z² = 2ax + 2by + 2cz + d
  const A = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], B = [0, 0, 0, 0];
  for (const [x, y, z] of pts) { const r = [2 * x, 2 * y, 2 * z, 1], v = x * x + y * y + z * z; for (let i = 0; i < 4; i++) { B[i] += r[i] * v; for (let j = 0; j < 4; j++) A[i][j] += r[i] * r[j]; } }
  for (let i = 0; i < 4; i++) { let p = i; for (let j = i + 1; j < 4; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; [B[i], B[p]] = [B[p], B[i]]; for (let j = i + 1; j < 4; j++) { const f = A[j][i] / A[i][i]; for (let k = i; k < 4; k++) A[j][k] -= f * A[i][k]; B[j] -= f * B[i]; } }
  const s = [0, 0, 0, 0]; for (let i = 3; i >= 0; i--) { let v = B[i]; for (let k = i + 1; k < 4; k++) v -= A[i][k] * s[k]; s[i] = v / A[i][i]; }
  return new THREE.Vector3(s[0], s[1], s[2]);
}
function build(data) {
  const [sac, coc] = splitTailbone(data.sacrum);
  for (const [id, d] of [['sacrum', sac], ['coccyx', coc], ['right_hip_bone', data.right_hip_bone], ['left_hip_bone', data.left_hip_bone]]) addMesh(id, d, 'bone').matrixAutoUpdate = false;
  for (const v of V.slice(1)) addMesh(v, data[v], 'bone').matrixAutoUpdate = false;
  for (const sg of SEGS) if (sg.disc) {
    discFrame(sg.disc, data[sg.disc].pos); const m = addMesh(sg.disc, data[sg.disc], 'spinaldisc');
    // the low back discs carry the colours: less sheen and gloss, which would wash them out seen edge-on
    if (sg.region === 'low') { m.material.sheen = 0; m.material.clearcoat = 0.25; m.material.roughness = 0.5; }
  }
  for (const id of ['spinal_cord', 'nerve_roots']) addMesh(id, data[id], 'nerve');
  // legs: bones stay still (feet on the floor, knees straight)
  for (const b of LEG_BONES) {
    const d = data[`leg_${b}`]; if (!d) continue;
    addMesh(`R_${b}`, d, 'bone', { leg: true, bvh: false });
    addMesh(`L_${b}`, mirror(d), 'bone', { leg: true, bvh: false });
  }
  hip.copy(hipCentre(meshes.R_femur.geometry.attributes.position.array));
  for (const id of Object.keys(MUS)) {
    if (id.startsWith('leg_')) { addMesh(`R_${id.slice(4)}`, data[id], 'muscle', { leg: true, mus: MUS[id], bvh: false }); addMesh(`L_${id.slice(4)}`, mirror(data[id]), 'muscle', { leg: true, mus: MUS[id], bvh: false }); }
    else addMesh(id, data[id], 'muscle', { mus: MUS[id], bvh: false });
  }
  for (const n of LEG_NERVES) {
    for (const m of [addMesh(`R_${n}`, data[`leg_${n}`], 'nerve', { leg: true, bvh: false }), addMesh(`L_${n}`, mirror(data[`leg_${n}`]), 'nerve', { leg: true, bvh: false })]) {
      // drawn thicker than the scan so the sciatic nerve and its branches stand out
      const P = m.geometry.attributes.position.array, N = m.geometry.attributes.normal.array, t = n === 'sciatic_nerve' ? 0.3 : 0.18;
      for (let i = 0; i < P.length; i++) P[i] += N[i] * t;
      m.geometry.computeBoundingSphere(); m.material.emissive = new THREE.Color(0xff3010); m.material.emissiveIntensity = 0;
    }
  }
  for (const id of [...V, 'coccyx', 'right_hip_bone', 'left_hip_bone', ...SEGS.map((s) => s.disc).filter(Boolean)]) pickable.push(meshes[id]);

  const dc = (id) => DISC[id];
  nodes = V.map((v, k) => {
    const below = SEGS[k - 1]?.disc, above = SEGS[k]?.disc;
    if (v === 'sacrum') return dc(SEGS[0].disc).c.clone().addScaledVector(dc(SEGS[0].disc).n, -1.8);
    if (v === 'c1') { meshes.c1.geometry.computeBoundingBox(); return meshes.c1.geometry.boundingBox.getCenter(new THREE.Vector3()); }
    if (!above) return dc(below).c.clone().addScaledVector(dc(below).n, 1.3);
    return dc(below).c.clone().add(dc(above).c).multiplyScalar(0.5);
  });
  const P2 = meshes.c2.geometry.attributes.position.array; let top = 0; for (let i = 0; i < P2.length; i += 3) if (P2[i + 1] > P2[top * 3 + 1] && Math.abs(P2[i]) < 0.8) top = i / 3;
  const dens = new THREE.Vector3(P2[top * 3], P2[top * 3 + 1] - 0.7, P2[top * 3 + 2]);
  SEGS.forEach((sg, k) => {
    const d = dc(sg.disc || SEGS[k - 1].disc);
    axes[k] = { n: d.n, f: d.f, s: d.s };
    pivots[k] = sg.disc ? d.c.clone().addScaledVector(d.f, -0.25 * d.rAt(Math.PI)).addScaledVector(d.n, -0.35 * d.hh) : dens;
  });

  // nerve roots: one piece per root; its level, side, the point nearest the middle and the outer end
  {
    const g = meshes.nerve_roots.geometry, P = g.attributes.position.array, I = g.index.array, n = P.length / 3, par = new Int32Array(n).map((_, i) => i);
    const f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    for (let t = 0; t < I.length; t += 3) { const a = f(I[t]); par[f(I[t + 1])] = a; par[f(I[t + 2])] = a; }
    const comp = new Int32Array(n), roots = new Map();
    for (let i = 0; i < n; i++) { const r = f(i); if (!roots.has(r)) roots.set(r, { id: roots.size, inner: i, outer: i }); const o = roots.get(r); comp[i] = o.id; if (Math.abs(P[i * 3]) < Math.abs(P[o.inner * 3])) o.inner = i; if (Math.abs(P[i * 3]) > Math.abs(P[o.outer * 3])) o.outer = i; }
    rootComps = [...roots.values()].map((o) => { const y = P[o.inner * 3 + 1]; const sg = SEGS.filter((s) => s.disc).reduce((a, s) => (Math.abs(DISC[s.disc].c.y - y) < Math.abs(DISC[a.disc].c.y - y) ? s : a)); return { seg: sg.k, side: P[o.inner * 3] > 0 ? 1 : -1, inner: new THREE.Vector3().fromArray(P, o.inner * 3), outer: new THREE.Vector3().fromArray(P, o.outer * 3) }; });
    meshes.nerve_roots.userData.comp = comp;
  }
  // traversing roots of the low back (modelled, as on the Spine Movement page)
  {
    const C = meshes.spinal_cord.geometry.attributes.position.array, parts = [], comps = [];
    for (const sg of SEGS) if (sg.disc && sg.region === 'low') {
      const d = DISC[sg.disc], yA = d.c.y + 1.7, cA = new THREE.Vector3(); let cnt = 0, rc = 0;
      for (let i = 0; i < C.length; i += 3) if (Math.abs(C[i + 1] - yA) < 0.4) { cA.x += C[i]; cA.y += C[i + 1]; cA.z += C[i + 2]; cnt++; }
      cA.divideScalar(cnt); for (let i = 0; i < C.length; i += 3) if (Math.abs(C[i + 1] - yA) < 0.4) rc = Math.max(rc, Math.hypot(C[i] - cA.x, C[i + 2] - cA.z));
      for (const side of [1, -1]) {
        const a = side > 0 ? Math.PI - 0.5 : -(Math.PI - 0.5), u = d.f.clone().multiplyScalar(Math.cos(a)).addScaledVector(d.s, Math.sin(a));
        const start = cA.clone().add(new THREE.Vector3(side * 0.5 * rc, 0, 0)), mid = d.c.clone().addScaledVector(u, d.rAt(a) + 0.3);
        const next = rootComps.find((r) => r.seg === sg.k - 1 && r.side === side);
        const end = sg.lo !== 'sacrum' && next ? next.inner.clone() : mid.clone().add(new THREE.Vector3(side * 0.5, -2.6, -0.5));
        const curve = new THREE.CatmullRomCurve3([start, start.clone().lerp(mid, 0.5).add(new THREE.Vector3(side * 0.15, 0, 0)), mid, mid.clone().lerp(end, 0.5), end], false, 'centripetal');
        const tube = new THREE.TubeGeometry(curve, 28, 0.21, 10, false);
        comps.push({ seg: sg.k, side, n: tube.attributes.position.count, end }); parts.push(tube);
      }
    }
    addMesh('traversing_roots', packTubes(parts), 'nerve').userData.comp = compOf(parts);
    travComps = comps;
  }
  // the nerves from the lowest roots to the top of the sciatic nerve in the buttock (lumbosacral trunk and plexus,
  // modelled as one bundle per side)
  {
    const R = meshes.R_sciatic_nerve.geometry.attributes.position.array; let t = 0; for (let i = 0; i < R.length; i += 3) if (R[i + 1] > R[t * 3 + 1]) t = i / 3;
    const topR = new THREE.Vector3().fromArray(R, t * 3), parts = [];
    for (const side of [-1, 1]) {
      const top = topR.clone(); top.x *= -side; // topR is on the right (x < 0)
      const starts = rootComps.filter((r) => r.side === side && r.seg === 0).map((r) => r.outer);
      const s1 = travComps.find((c) => c.seg === 0 && c.side === side)?.end;
      if (s1) starts.push(s1);
      for (const s of starts) {
        const mid = s.clone().lerp(top, 0.5).add(new THREE.Vector3(side * 0.6, -0.5, 1.2));
        parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([s, mid, top.clone().add(new THREE.Vector3(0, 0.3, 0))], false, 'centripetal'), 24, 0.34, 10, false));
      }
    }
    addMesh('plexus', packTubes(parts), 'nerve');
  }
  // skinning: discs blend the vertebra below and above by height; cord, roots and spine muscles by where they
  // project on the line through the vertebral bodies (the pelvis below it); muscles and nerves that reach the legs fade
  // to still (g = 1) toward their lower ends
  for (const sg of SEGS) if (sg.disc) {
    const d = DISC[sg.disc], mesh = meshes[sg.disc], n = d.A.length, w = new Float32Array(n), k = new Uint8Array(n).fill(sg.k);
    for (let i = 0; i < n; i++) w[i] = ss(-1.05, 1.05, d.Tt[i] / d.hh);
    skinned.push({ mesh, rest: Float32Array.from(mesh.geometry.attributes.position.array), base: Float32Array.from(mesh.geometry.attributes.position.array), restN: Float32Array.from(mesh.geometry.attributes.normal.array), k, w, disc: sg.disc, baseCol: Float32Array.from(mesh.geometry.attributes.color.array) });
  }
  const GROUND = { // [y where it is fully still, y where it fully follows the pelvis] (cm)
    psoas: [-17, -7], iliacus: [-17, -7], gluteus_maximus: [-22, -6], gluteus_medius: [-12, -2], sciatic_nerve: [-24, -8],
    semitendinosus: 'ham', semimembranosus: 'ham', biceps_femoris: 'ham',
  };
  const chainIds = ['spinal_cord', 'nerve_roots', 'traversing_roots', 'plexus', 'erector_spinae', 'deep_back_muscles', 'psoas', 'iliacus'];
  const legSkin = ['gluteus_maximus', 'gluteus_medius', 'semitendinosus', 'semimembranosus', 'biceps_femoris', 'sciatic_nerve'];
  for (const id of [...chainIds, ...legSkin.flatMap((b) => [`R_${b}`, `L_${b}`])]) {
    const mesh = meshes[id], P = mesh.geometry.attributes.position.array, n = P.length / 3, w = new Float32Array(n), k = new Uint8Array(n), g = new Float32Array(n);
    const p = new THREE.Vector3(), ab = new THREE.Vector3(), ap = new THREE.Vector3(), leg = !!mesh.userData.leg, base = leg ? id.slice(2) : id, gr = GROUND[base];
    let yMax = -1e9; if (gr === 'ham') for (let i = 1; i < P.length; i += 3) yMax = Math.max(yMax, P[i]);
    for (let i = 0; i < n; i++) {
      p.fromArray(P, i * 3);
      if (!leg) {
        let best = 1e9, bk = 0, bt = 0;
        for (let j = 0; j < nodes.length - 1; j++) { ab.subVectors(nodes[j + 1], nodes[j]); ap.subVectors(p, nodes[j]); const t = clamp(ap.dot(ab) / ab.lengthSq(), 0, 1); const dd = ap.addScaledVector(ab, -t).lengthSq(); if (dd < best) { best = dd; bk = j; bt = t; } }
        k[i] = bk; w[i] = bt;
      }
      // hamstrings: from the sitting bone (moves with the pelvis) to below the knee (still), stretched evenly
      if (gr === 'ham') g[i] = 1 - clamp((p.y + 58) / (yMax + 58), 0, 1);
      else if (gr) g[i] = 1 - ss(gr[0], gr[1], p.y);
    }
    skinned.push({ mesh, rest: Float32Array.from(P), restN: Float32Array.from(mesh.geometry.attributes.normal.array), k, w, g: gr ? g : null, nerve: /spinal_cord|roots|plexus/.test(id), legNerve: /sciatic/.test(id), lig: /ligament/.test(id), mus: !!mesh.userData.mus, baseCol: Float32Array.from(mesh.geometry.attributes.color.array) });
  }
  // the soft centre of each low back disc, seen through the disc
  const nm = new THREE.MeshPhysicalMaterial({ color: 0xf4e3b0, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2, sheen: 0.6, sheenColor: 0xfff2cc, depthTest: true });
  const sph = new THREE.SphereGeometry(1, 28, 18);
  for (const k of LOWK) { const disc = SEGS[k].disc, m = new THREE.Mesh(sph, nm); m.matrixAutoUpdate = false; m.renderOrder = 1; m.userData = { id: disc, nucleus: true }; nucleus[disc] = m; scene.add(m); }
  // facet joints: where the back of each low back vertebra touches the one below (found on the models)
  findFacets();
  // bone spurs at the L5-S1 facet joints (modelled; grow with facet wear or 'Narrow nerve opening')
  const spurMat = mats.bone(); spurMat.vertexColors = false; spurMat.color.set(0xd9c59c);
  for (const side of [-1, 1]) {
    const f = facets.filter((x) => x.k === 0 && x.side === side && x.mesh === 'l5'), c = new THREE.Vector3();
    const P = meshes.l5.geometry.attributes.position.array; for (const x of f) c.add(new THREE.Vector3().fromArray(P, x.i * 3)); c.divideScalar(Math.max(1, f.length));
    const root = rootComps.find((r) => r.seg === 0 && r.side === side);
    const at = root ? c.clone().lerp(root.inner, 0.3) : c;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), spurMat); m.matrixAutoUpdate = false; m.userData = { spur: side, at, toward: root ? root.inner.clone().sub(c).normalize() : new THREE.Vector3(0, 0, 1) }; scene.add(m); spurs[side] = m;
  }
}
const spurs = {};
// the spot where the nerve is pressed or pinched: a pulsing red glow seen through bone, with a ring around it
const hot = new THREE.Group(); hot.renderOrder = 20; hot.visible = false;
{
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff2a10, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false }));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.09, 8, 48), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }));
  for (const m of [glow, core, ring]) { m.renderOrder = 20; hot.add(m); }
  hot.userData = { glow, core, ring }; scene.add(hot);
}
let hotAt = null; // world point of the pressed spot
function packTubes(parts) {
  let n = 0; for (const t of parts) n += t.attributes.position.count;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 4).fill(1).map((v, i) => ((i & 3) === 3 ? 1 : 0.92)), idx = [];
  let o = 0;
  for (const t of parts) { const c = t.attributes.position.count; pos.set(t.attributes.position.array, o * 3); nrm.set(t.attributes.normal.array, o * 3); uv.set(t.attributes.uv.array, o * 2); for (const v of t.index.array) idx.push(v + o); o += c; }
  return { pos, nrm, col, uv: uv.map((v, i) => (i & 1 ? v : v * 8)), idx: Uint32Array.from(idx) };
}
function compOf(parts) { let n = 0; for (const t of parts) n += t.attributes.position.count; const comp = new Int32Array(n); let o = 0; parts.forEach((t, ci) => { const c = t.attributes.position.count; comp.fill(ci, o, o + c); o += c; }); return comp; }

let facets = []; // { mesh id, i vertex, k level, side }
function findFacets() {
  const q = new THREE.Vector3(), hit = {};
  for (const k of LOWK) {
    const sg = SEGS[k], d = DISC[sg.disc], lo = sg.lo, up = sg.up, back = d.rAt(Math.PI);
    for (const [a, b] of [[up, lo], [lo, up]]) {
      const P = meshes[a].geometry.attributes.position.array, tree = meshes[b].geometry.boundsTree;
      for (let i = 0; i < P.length / 3; i++) {
        q.fromArray(P, i * 3);
        const r = q.clone().sub(d.c), depth = r.dot(d.f), h = r.dot(d.n);
        if (depth > -(back + 1.4) || depth < -(back + 5) || Math.abs(h) > 4 || Math.abs(q.x) < 0.9) continue;
        const lim = k === 0 ? 0.8 : 0.5, res = tree.closestPointToPoint(q, hit, 0, lim);
        if (res && res.distance < lim) facets.push({ mesh: a, i, k, side: q.x > 0 ? 1 : -1, near: 1 - res.distance / lim });
      }
    }
  }
  const byMesh = {}; for (const f of facets) (byMesh[f.mesh] ||= []).push(f);
  for (const [id, list] of Object.entries(byMesh)) meshes[id].userData.facets = list, meshes[id].userData.baseCol = Float32Array.from(meshes[id].geometry.attributes.color.array);
}

// ---------- the pose: pelvis tip, spine bend and lean ----------
function config(c = state) {
  const st = MODEL[c.style], hipLimit = c.tightHam ? MODEL.HAM_LIMIT : MODEL.HAM_HEALTHY;
  const hipF = Math.min(st.hip, hipLimit), deficit = (st.hip - hipF) / st.hip;
  return { hipF, deficit, low: st.low + deficit * MODEL.MAKE_UP, mid: st.mid + deficit * MODEL.MAKE_UP * 0.5, neck: st.neck, hipLimit,
    tiltBase: (c.tightHip ? MODEL.TILT : 0) + (c.weakGlute ? MODEL.TILT : 0), load: c.load ? MODEL.LOAD : 1, core: c.weakCore };
}
// segment angles (degrees) and pelvis tip for a bend b (-1 lean back .. 1 touch toes) and lean l (-1 right .. 1 left)
function anglesFor(b, l, c = config()) {
  const out = SEGS.map((sg, k) => {
    const [fe, lb] = ROM[sg.label], share = FLEX_SHARE[sg.region], low = sg.region === 'low';
    let flex;
    if (b >= 0) flex = b * fe * share * (sg.region === 'neck' ? c.neck : sg.region === 'mid' ? c.mid : c.low * (c.core ? MODEL.CORE[k] : 1));
    else flex = b * fe * (1 - share) * (low ? MODEL.BACK_LOW * (c.core ? MODEL.CORE[k] : 1) : sg.region === 'mid' ? 0.45 : 0.5);
    if (low) flex -= c.tiltBase * MODEL.LORD[k] * (1 - Math.max(0, b));
    return { flex, lat: l * lb * LIVE.lat * (low && c.core ? MODEL.CORE[k] : 1), rot: 0 };
  });
  const t = c.tiltBase + (b >= 0 ? b * c.hipF : b * MODEL.BACK_HIP);
  return { a: out, tilt: t };
}
// strain on the back of a low back disc (1 = end of its normal forward range; heavy load multiplies), pressure on a
// facet joint (1 = end of its normal backward range, with leaning to that side adding), and the squeeze on the L5 root
// in its opening at L5-S1
const discStrain = (A, k, c = config()) => { const [fe] = ROM[SEGS[k].label]; return Math.max(0, A[k].flex) / (fe * FLEX_SHARE.low) * c.load; };
const facetPress = (A, k, side, c = config()) => { const [fe, lb] = ROM[SEGS[k].label]; return (Math.max(0, -A[k].flex) / (fe * (1 - FLEX_SHARE.low)) + 0.6 * Math.max(0, side * A[k].lat) / (lb * LIVE.lat)) * (c.load > 1 ? 1.2 : 1); };
const spurLevel = (side) => (state.narrow ? 1 : ss(MODEL.SPUR_AT[0], MODEL.SPUR_AT[1], wear.facet[0][side > 0 ? 1 : 0]));
function pinch(A, side) {
  const [fe, lb] = ROM['L5-S1'], a = A[0], ext = Math.max(0, -a.flex) / (fe * (1 - FLEX_SHARE.low)), fl = Math.max(0, a.flex) / (fe * FLEX_SHARE.low), sd = Math.max(0, side * a.lat) / (lb * LIVE.lat);
  return 0.6 * spurLevel(side) + 0.45 * Math.min(ext, 1.5) + 0.45 * sd - 0.25 * fl;
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), R4 = new THREE.Matrix4(), T4 = new THREE.Matrix4();
function pose() {
  const r = anglesFor(state.bend, state.lean); segAngles = r.a; tilt = r.tilt;
  // the pelvis tips about the line through the hip joints
  M[0].makeTranslation(0, hip.y, hip.z).multiply(R4.makeRotationX(tilt * D)).multiply(T4.makeTranslation(0, -hip.y, -hip.z));
  for (let k = 0; k < SEGS.length; k++) {
    const a = segAngles[k], ax = axes[k];
    qa.setFromAxisAngle(ax.s, a.flex * D); qb.setFromAxisAngle(ax.f, -a.lat * D); qc.setFromAxisAngle(ax.n, a.rot * D);
    R4.makeRotationFromQuaternion(qa.multiply(qb).multiply(qc));
    const p = pivots[k];
    M[k + 1].copy(M[k]).multiply(T4.makeTranslation(p.x, p.y, p.z)).multiply(R4).multiply(T4.makeTranslation(-p.x, -p.y, -p.z));
  }
  for (const id of ['sacrum', 'coccyx', 'right_hip_bone', 'left_hip_bone']) { meshes[id].matrix.copy(M[0]); meshes[id].matrixWorldNeedsUpdate = true; }
  V.forEach((v, k) => { if (k) { meshes[v].matrix.copy(M[k]); meshes[v].matrixWorldNeedsUpdate = true; } });
  updateBulges();
  for (const d of Object.keys(herni)) reshapeDisc(d);
  for (const k of LOWK) if (!herni[SEGS[k].disc]) { const o = skinned.find((x) => x.disc === SEGS[k].disc); if (o.bulged) { o.rest.set(o.base); o.bulged = false; o.mesh.geometry.computeVertexNormals(); } }
  skinAll();
}
function skinOne(o) {
  const g = o.mesh.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, R = o.rest, RN = o.restN, n = R.length / 3, G = o.g;
  const E = M.map((m) => m.elements);
  for (let i = 0; i < n; i++) {
    const a = E[o.k[i]], b = E[o.k[i] + 1], w = o.w[i], u = 1 - w, x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2];
    const e = (j) => u * a[j] + w * b[j];
    let px = e(0) * x + e(4) * y + e(8) * z + e(12), py = e(1) * x + e(5) * y + e(9) * z + e(13), pz = e(2) * x + e(6) * y + e(10) * z + e(14);
    const nx = RN[i * 3], ny = RN[i * 3 + 1], nz = RN[i * 3 + 2];
    let mx = e(0) * nx + e(4) * ny + e(8) * nz, my = e(1) * nx + e(5) * ny + e(9) * nz, mz = e(2) * nx + e(6) * ny + e(10) * nz;
    if (G && G[i] > 0) { const t = G[i]; px += (x - px) * t; py += (y - py) * t; pz += (z - pz) * t; mx += (nx - mx) * t; my += (ny - my) * t; mz += (nz - mz) * t; }
    P[i * 3] = px; P[i * 3 + 1] = py; P[i * 3 + 2] = pz; N[i * 3] = mx; N[i * 3 + 1] = my; N[i * 3 + 2] = mz;
  }
  g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  g.computeBoundingSphere();
  o.dirty = true; o.stale = false;
}
function skinAll() {
  for (const o of skinned) if (o.disc) skinOne(o);
  updateNuclei();
  for (const o of skinned) if (!o.disc) { if (o.mesh.visible) skinOne(o); else o.stale = true; }
  pressNerves();
  for (const o of skinned) if (o.disc && o.bulged) o.mesh.geometry.computeVertexNormals();
  paint();
  placeSpurs();
  schedule();
}
const midM = (k, t = 0.5) => { const m = new THREE.Matrix4(), a = M[k].elements, b = M[k + 1].elements; for (let j = 0; j < 16; j++) m.elements[j] = a[j] * (1 - t) + b[j] * t; return m; };

// ---------- discs: the soft centre and, after wear, a bulge (as on the Spine Movement page) ----------
const segOf = (disc) => SEGS.find((s) => s.disc === disc);
function bendShift(disc) {
  const sg = segOf(disc), a = segAngles[sg.k], [fe, lb] = ROM[sg.label];
  return { f: -clamp(a.flex / Math.max(1, fe * FLEX_SHARE[sg.region]), -1.3, 1.3), s: -clamp(a.lat / Math.max(1, lb * LIVE.lat), -1, 1) };
}
function effective(disc) {
  const h = herni[disc] || { a: Math.PI, m: 0 };
  if (h.m < 0.02) return { a: h.a, m: 0 };
  const b = bendShift(disc), proj = b.f * Math.cos(h.a) + b.s * Math.sin(h.a);
  return { a: h.a, m: clamp(h.m + 0.15 * proj * (state.load ? 1.3 : 1), 0, 0.72) };
}
const unitAt = (d, a) => d.f.clone().multiplyScalar(Math.cos(a)).addScaledVector(d.s, Math.sin(a));
const gapCache = new Map();
function room(disc, a) {
  const key = `${disc}:${Math.round(a / (5 * D))}`; if (gapCache.has(key)) return gapCache.get(key);
  const d = DISC[disc], tg = { ...target(disc, a), seg: segOf(disc).k }, u = unitAt(d, a), E = d.c.clone().addScaledVector(u, d.rAt(a)), p = new THREE.Vector3();
  const rA0 = Math.max(d.hh * 0.95, 0.5); let best = 1e9, rs = rA0;
  for (const o of skinned) if (o.nerve) for (let i = 0, n = o.rest.length / 3; i < n; i++) {
    if (!isTarget(o, i, tg)) continue;
    p.fromArray(o.rest, i * 3).sub(E); const t = p.dot(u), l = Math.sqrt(Math.max(0, p.lengthSq() - t * t));
    if (t < -0.3 || l > 1.05) continue;
    const R = Math.max(rA0, l + 0.05), need = t + R - Math.sqrt(R * R - l * l);
    if (need < best) { best = need; rs = R; }
  }
  const r = best > 1e8 ? { T: 0.6, rA: rA0, none: true } : { T: clamp(best, 0.12, 1.4), rA: rs };
  gapCache.set(key, r); return r;
}
function reach(disc, a, m) { const T = room(disc, a).T; return m <= 0.5 ? T * (m / 0.5) : T + 0.5 * (m - 0.5) / 0.5; }
function reshapeDisc(disc) {
  const o = skinned.find((x) => x.disc === disc), d = DISC[disc], { a, m } = effective(disc);
  const ring = m ? Math.min(reach(disc, a, m), reach(disc, a, 0.65)) : 0, broad = 0.05 * ss(0, 0.3, m);
  const B = o.base, R = o.rest, n = d.A.length;
  const sb = 0.9, sf = mix(0.55, 0.42, m);
  for (let i = 0; i < n; i++) {
    const dl = wrap(d.A[i] - a), r = d.rAt(d.A[i]), q = Math.min(1.2, d.Rr[i] / r), t = d.Tt[i] / d.hh;
    const amt = m ? (r * broad * Math.exp(-(dl * dl) / (2 * sb * sb)) + ring * Math.exp(-(dl * dl) / (2 * sf * sf))) * Math.max(0, 1 - 0.55 * t * t) * q * q : 0;
    const ca = Math.cos(d.A[i]), sa = Math.sin(d.A[i]);
    for (let k = 0; k < 3; k++) R[i * 3 + k] = B[i * 3 + k] + (ca * d.f.getComponent(k) + sa * d.s.getComponent(k)) * amt;
  }
  o.bulged = m > 0;
}
function nucleusAt(disc) {
  const d = DISC[disc], { a, m } = effective(disc), b = bendShift(disc), r = d.rAt(a), u = unitAt(d, a);
  const rx = 0.33 * d.rMean, ry = d.hh * 0.6;
  const inside = r * 0.1 + (r + reach(disc, a, 0.65) - rx - r * 0.1 - 0.15) * (m / 0.65);
  const off = !m ? 0 : m <= 0.65 ? inside : r + reach(disc, a, m) - rx * 0.95;
  // with bending the soft centre is squeezed away from the side that closes (drawn larger than life so it shows)
  const c = d.c.clone().addScaledVector(u, off).addScaledVector(d.f, b.f * 0.2 * d.rMean).addScaledVector(d.s, b.s * 0.15 * d.rMean);
  return { c, rx, ry, u };
}
function blobs(disc) {
  const d = DISC[disc], { a, m } = effective(disc), r = d.rAt(a), u = unitAt(d, a);
  const rA = room(disc, a).rA, ring = Math.min(reach(disc, a, m), reach(disc, a, 0.65));
  const list = [{ c: d.c.clone().addScaledVector(u, r + ring - rA), r: rA }];
  if (m > 0.65) { const nu = nucleusAt(disc), rn = Math.min(nu.rx, d.hh * 1.2); list.push({ c: nu.c.clone().addScaledVector(u, nu.rx * 0.95 - rn), r: rn }); }
  return { u, list, m, a };
}
function updateNuclei() {
  for (const k of LOWK) {
    const disc = SEGS[k].disc, nm = nucleus[disc], d = DISC[disc], nu = nucleusAt(disc);
    const sq = 1 - 0.12 * Math.abs(bendShift(disc).f); // flattened a little at the closed side
    const B = new THREE.Matrix4().makeBasis(d.f.clone().multiplyScalar(nu.rx), d.n.clone().multiplyScalar(nu.ry * sq), d.s.clone().multiplyScalar(nu.rx * 1.15)).setPosition(nu.c);
    nm.matrix.copy(midM(k)).multiply(B); nm.matrixWorldNeedsUpdate = true;
  }
}
// discs bulge where their back has worn (and L4-L5 from the start, if chosen)
function updateBulges() {
  for (const k of LOWK) {
    const disc = SEGS[k].disc, m = Math.max(state.discStart && k === 1 ? MODEL.START_BULGE : 0, MODEL.BULGE_MAX * ss(MODEL.BULGE_AT[0], MODEL.BULGE_AT[1], wear.disc[k]));
    if (m > 0.02) herni[disc] = { a: BULGE_DIR, m }; else delete herni[disc];
  }
}

// ---------- nerves: pushed by a bulge, pinched in their opening; which root, and where it is felt ----------
const contact = {};
function zoneOf(a) {
  const phi = Math.abs(wrap(Math.PI - a)) / D, side = Math.sin(a) >= 0 ? 'left' : 'right';
  const zone = phi < 12 ? 'central' : phi < 38 ? 'paracentral' : phi < 75 ? 'foraminal' : phi < 105 ? 'far lateral' : 'front';
  return { zone, side, phi };
}
function rootNames(sg) {
  const up = sg.up, lo = sg.lo, n = +up.slice(1);
  if (up[0] === 'c') return { exit: `C${n + 1}`, run: `C${n + 1}` };
  if (up[0] === 't') return { exit: `T${n}`, run: up === 't12' ? 'L1' : `T${n + 1}` };
  return { exit: `L${n}`, run: lo === 'sacrum' ? 'S1' : `L${n + 1}` };
}
function target(disc, a) {
  const sg = segOf(disc), { zone, side } = zoneOf(a), r = rootNames(sg), sgn = side === 'left' ? 1 : -1;
  if (zone === 'paracentral') return { zone, side, trav: { seg: sg.k, side: sgn }, name: `the ${side} ${r.run} nerve root`, rootName: r.run };
  return { zone, side, root: { seg: sg.k, side: sgn }, name: `the ${side} ${r.exit} nerve root`, rootName: r.exit };
}
function isTarget(o, i, tg) {
  const id = o.mesh.name;
  if (id === 'nerve_roots' && tg.root) { const rc = rootComps[o.mesh.userData.comp[i]]; return rc.seg === tg.root.seg && rc.side === tg.root.side; }
  if (id === 'traversing_roots' && tg.trav) { const rc = travComps[o.mesh.userData.comp[i]]; return rc.seg === tg.trav.seg && rc.side === tg.trav.side; }
  return false;
}
const AREA = {
  L5: 'the buttock, the back and outside of the thigh, the outside of the shin, the top of the foot and the big toe',
  S1: 'the buttock, the back of the thigh, the calf, the sole and the outside of the foot',
};
let sci = { level: 0, roots: [], pinch: 0, pinchSide: SIDE }; // sciatica now
function pressNerves() {
  for (const k of Object.keys(contact)) delete contact[k];
  for (const o of skinned) if (o.nerve && o.marked) { o.mesh.geometry.attributes.color.array.set(o.baseCol); o.mesh.geometry.attributes.color.needsUpdate = true; o.marked = false; }
  const list = Object.keys(herni).filter((d) => effective(d).m > 0.02);
  const p = new THREE.Vector3(), dv = new THREE.Vector3();
  for (const disc of list) {
    const sg = segOf(disc), MM = midM(sg.k), b = blobs(disc), tg = { ...target(disc, b.a), seg: sg.k };
    const W = b.list.map((x) => ({ c: x.c.clone().applyMatrix4(MM), r: x.r }));
    let gapT = 1e9;
    for (const o of skinned) if (o.nerve || o.lig) {
      if (!o.mesh.visible && !o.lig) continue;
      const g = o.mesh.geometry, P = g.attributes.position.array, C = g.attributes.color.array, n = P.length / 3;
      const F = 0.5, gap = 0.04;
      for (let i = 0; i < n; i++) {
        if (Math.abs(o.k[i] + o.w[i] - (sg.k + 0.5)) > 1.8) continue;
        p.fromArray(P, i * 3);
        const tgt = o.nerve && isTarget(o, i, tg);
        let mark = 0;
        for (const s of W) {
          dv.subVectors(p, s.c); const d = dv.length() || 1e-6, R0 = s.r + gap, x = R0 + F - d;
          if (tgt) { gapT = Math.min(gapT, d - s.r); mark = Math.max(mark, ss(R0 + F * 1.6, R0 + 0.05, d)); }
          if (x > 0) { const disp = x < 2 * F ? (x * x) / (4 * F) : x - F; p.addScaledVector(dv, disp / d); }
        }
        P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z;
        if (mark > 0.01 && b.m > 0.3) { redden(C, o.baseCol, i, mark); o.marked = true; }
      }
      g.attributes.position.needsUpdate = true; if (o.marked) g.attributes.color.needsUpdate = true;
    }
    contact[disc] = { gapT, tg };
  }
  // the L5 roots in their openings at L5-S1
  const roots = [];
  let pinchMax = 0, pinchSide = SIDE;
  for (const side of [-1, 1]) { const pz = pinch(segAngles, side); if (pz > pinchMax) { pinchMax = pz; pinchSide = side; } }
  const o = skinned.find((x) => x.mesh.name === 'nerve_roots');
  if (pinchMax > 0.75 && o) {
    const C = o.mesh.geometry.attributes.color.array, comp = o.mesh.userData.comp, mk = ss(0.75, 1.05, pinchMax);
    for (let i = 0; i < comp.length; i++) { const rc = rootComps[comp[i]]; if (rc.seg === 0 && rc.side === pinchSide) redden(C, o.baseCol, i, mk); }
    o.marked = true; o.mesh.geometry.attributes.color.needsUpdate = true;
  }
  let level = 0;
  if (pinchMax >= 1) { level = Math.max(level, 0.45 + 0.55 * ss(1, 1.4, pinchMax)); roots.push('L5'); }
  for (const c of Object.values(contact)) if (c.gapT <= 0.12) { level = Math.max(level, c.gapT < -0.15 ? 1 : 0.6); if (!roots.includes(c.tg.rootName)) roots.push(c.tg.rootName); }
  sci = { level, roots, pinch: pinchMax, pinchSide };
  hotAt = null;
  for (const [disc, ct] of Object.entries(contact)) if (ct.gapT <= 0.12) {
    // where the bulge meets the root: the tip of the bulge, moved a little toward the nerve
    const b = blobs(disc), sg = segOf(disc), MM = midM(sg.k), last = b.list[b.list.length - 1];
    hotAt = last.c.clone().addScaledVector(b.u, last.r * 0.9).applyMatrix4(MM);
  }
  if (!hotAt && pinchMax >= 1) { const r = rootComps.find((x) => x.seg === 0 && x.side === pinchSide); if (r) hotAt = r.inner.clone().lerp(r.outer, 0.18).applyMatrix4(midM(0)); }
}
function redden(C, B, i, t) { C[i * 4] = B[i * 4] * (1 + 0.15 * t); C[i * 4 + 1] = B[i * 4 + 1] * (1 - 0.62 * t); C[i * 4 + 2] = B[i * 4 + 2] * (1 - 0.75 * t); }

// ---------- colour: strain and wear on the discs and facet joints, weak and tight muscles, the nerve down the leg ----------
function paint() {
  const c = config();
  for (const k of LOWK) {
    const disc = SEGS[k].disc, o = skinned.find((x) => x.disc === disc), d = DISC[disc], C = o.mesh.geometry.attributes.color.array, B = o.baseCol;
    const s = discStrain(segAngles, k, c), red = ss(0.45, 1.25, s), w = clamp(wear.disc[k], 0, 1), tear = ss(0.2, 0.6, w);
    for (let i = 0; i < d.A.length; i++) {
      // the back half of the ring, most at the very back (A = 0 is the front)
      const A = d.A[i], back = Math.pow(clamp((0.35 - Math.cos(A)) / 1.35, 0, 1), 1.2), q = ss(0.45, 1, d.Rr[i] / d.rAt(A)), o0 = B[i * 4], lit = 0.55 + 0.45 * o0;
      let r = B[i * 4], g = B[i * 4 + 1], b = B[i * 4 + 2];
      const wr = w * back * q;
      if (wr > 0.01) { r = mix(r, 0.95 * lit, wr * 0.85); g = mix(g, 0.72 * lit, wr * 0.85); b = mix(b, 0.25 * lit, wr * 0.85); }
      // small tears in the back of the outer ring
      const streak = tear * back * q * ss(0.55, 0.95, Math.sin(A * 23 + d.Tt[i] * 1.7) * 0.5 + Math.sin(A * 9.3) * 0.5);
      if (streak > 0.01) { r = mix(r, 0.42 * lit, streak); g = mix(g, 0.12 * lit, streak); b = mix(b, 0.06 * lit, streak); }
      const st = red * back * q;
      if (st > 0.01) { r = mix(r, 1.0 * lit, st); g = mix(g, 0.14 * lit, st); b = mix(b, 0.1 * lit, st); }
      C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b;
    }
    o.mesh.geometry.attributes.color.needsUpdate = true;
  }
  // facet joints
  for (const id of new Set(facets.map((f) => f.mesh))) {
    const m = meshes[id], C = m.geometry.attributes.color.array, B = m.userData.baseCol;
    for (const f of m.userData.facets) {
      const i = f.i, o0 = B[i * 4], nr = Math.pow(f.near, 0.4), pr = ss(0.4, 1.2, facetPress(segAngles, f.k, f.side, c)) * nr, w = clamp(wear.facet[f.k][f.side > 0 ? 1 : 0], 0, 1) * nr;
      let r = o0, g = B[i * 4 + 1], b = B[i * 4 + 2];
      const lit = 0.55 + 0.45 * o0;
      if (w > 0.01) { r = mix(r, 0.9 * lit, w * 0.85); g = mix(g, 0.62 * lit, w * 0.85); b = mix(b, 0.2 * lit, w * 0.85); }
      if (pr > 0.01) { r = mix(r, 1.0 * lit, pr); g = mix(g, 0.12 * lit, pr); b = mix(b, 0.1 * lit, pr); }
      C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b;
    }
    m.geometry.attributes.color.needsUpdate = true;
  }
  paintMuscles(c);
}
// how much each muscle is weak (orange) or tight (red; brighter when stretched)
function musRole(group, c = config()) {
  const ham = tilt / (state.tightHam ? MODEL.HAM_LIMIT : MODEL.HAM_HEALTHY);
  if (group === 'core') return state.weakCore ? { weak: 1 } : {};
  if (group === 'glute') return state.weakGlute ? { weak: 1 } : {};
  if (group === 'ham') return state.tightHam ? { tight: 1, stretch: ss(0.55, 1, ham) } : { stretch: 0.5 * ss(0.75, 1.05, ham) };
  if (group === 'hipflex') return state.tightHip ? { tight: 1, stretch: ss(0, 1, 0.55 + Math.max(0, -state.bend) * 0.6 - Math.max(0, state.bend) * 0.8) } : {};
  return {};
}
const chosen = (group) => { const r = musRole(group); return !!(r.weak || r.tight); };
const musPainted = new Map();
function paintMuscles(c) {
  for (const [id, mesh] of Object.entries(meshes)) {
    const grp = mesh.userData.mus; if (!grp || !mesh.visible) continue;
    const r = musRole(grp, c), key = `${r.weak || 0}:${r.tight || 0}:${(r.stretch || 0).toFixed(2)}`;
    if (musPainted.get(id) === key) continue; musPainted.set(id, key);
    const o = skinned.find((x) => x.mesh === mesh), B = o ? o.baseCol : (mesh.userData.baseCol ||= Float32Array.from(mesh.geometry.attributes.color.array)), C = mesh.geometry.attributes.color.array;
    for (let i = 0; i < C.length / 4; i++) {
      const lum = (B[i * 4] + B[i * 4 + 1] + B[i * 4 + 2]) / 3 * 1.6;
      let rr = B[i * 4], gg = B[i * 4 + 1], bb = B[i * 4 + 2];
      if (r.weak) { rr = lum * 1.05; gg = lum * 0.62; bb = lum * 0.25; }
      if (r.tight) { rr = lum * 0.8; gg = lum * 0.12; bb = lum * 0.16; }
      if (r.stretch) { rr = mix(rr, lum * 1.3, r.stretch); gg = mix(gg, lum * 0.18, r.stretch); bb = mix(bb, lum * 0.15, r.stretch); }
      C[i * 4] = rr; C[i * 4 + 1] = gg; C[i * 4 + 2] = bb;
    }
    mesh.geometry.attributes.color.needsUpdate = true;
  }
}
// the nerve down the leg on the side that hurts: the sciatic nerve and the branch the root mostly feeds glow, with a
// pulse running down toward where it is felt
function paintLegNerves(now) {
  hot.visible = !!hotAt && state.nerves;
  if (hot.visible) {
    const t = now / 1000, p = 0.5 + 0.5 * Math.sin(t * 5), { glow, core, ring } = hot.userData;
    hot.position.copy(hotAt); hot.quaternion.copy(camera.quaternion); hot.scale.setScalar(Math.max(1, camera.position.distanceTo(hotAt) / 55)); // stays visible when zoomed out
    glow.scale.setScalar(0.9 + 0.5 * p); glow.material.opacity = 0.35 + 0.3 * p;
    ring.scale.setScalar(0.8 + 0.6 * ((t * 0.9) % 1)); ring.material.opacity = 0.9 * (1 - ((t * 0.9) % 1));
    core.scale.setScalar(0.9 + 0.2 * p);
  }
  const side = sci.roots.length ? (sci.pinch >= 1 && !Object.values(contact).some((c) => c.gapT <= 0.12) ? sci.pinchSide : SIDE) : SIDE;
  const P = side < 0 ? 'R_' : 'L_', Q = side < 0 ? 'L_' : 'R_';
  const on = { sciatic_nerve: sci.level, plexus: sci.level, common_fibular_nerve: sci.roots.includes('L5') ? sci.level : 0, tibial_nerve: sci.roots.includes('S1') ? sci.level : 0 };
  const ph = (now / 1000) * 1.4;
  for (const n of LEG_NERVES) {
    for (const [pre, lv] of [[P, on[n]], [Q, 0]]) {
      const m = meshes[pre + n]; if (!m || !m.visible) continue;
      if (!lv && !m.userData.lit) continue;
      const o = skinned.find((x) => x.mesh === m), B = o ? o.baseCol : (m.userData.baseCol ||= Float32Array.from(m.geometry.attributes.color.array)), C = m.geometry.attributes.color.array, Pp = m.geometry.attributes.position.array;
      for (let i = 0; i < C.length / 4; i++) {
        const y = Pp[i * 3 + 1], pulse = 0.5 + 0.5 * Math.sin(y * 0.18 + ph * 6);
        if (lv) { const k = lv * (0.7 + 0.3 * pulse), o0 = (B[i * 4] + B[i * 4 + 1] + B[i * 4 + 2]) / 3; C[i * 4] = mix(B[i * 4], 0.9 + 0.1 * o0, k); C[i * 4 + 1] = mix(B[i * 4 + 1], 0.12 * o0, k); C[i * 4 + 2] = mix(B[i * 4 + 2], 0.06 * o0, k); } else redden(C, B, i, 0);
      }
      m.userData.lit = !!lv; m.geometry.attributes.color.needsUpdate = true;
      m.material.emissiveIntensity = lv ? lv * (0.55 + 0.3 * Math.sin(ph * 6)) : 0;
    }
  }
  // the bundle from the roots to the sciatic nerve
  const pl = skinned.find((x) => x.mesh.name === 'plexus');
  if (pl && (sci.level || pl.mesh.userData.lit)) {
    const C = pl.mesh.geometry.attributes.color.array, Pp = pl.mesh.geometry.attributes.position.array;
    for (let i = 0; i < C.length / 4; i++) redden(C, pl.baseCol, i, Pp[i * 3] * side > 0 ? sci.level * (0.6 + 0.4 * Math.sin(ph * 6)) : 0);
    pl.mesh.userData.lit = !!sci.level; pl.mesh.geometry.attributes.color.needsUpdate = true;
  }
}
function placeSpurs() {
  for (const side of [-1, 1]) {
    const m = spurs[side]; if (!m) continue;
    const lv = spurLevel(side); m.visible = lv > 0.02;
    if (!m.visible) continue;
    const r = 0.15 + 0.3 * lv, t = m.userData.toward, at = m.userData.at.clone().addScaledVector(t, -0.2 + 0.3 * lv);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), t);
    m.matrix.copy(M[1]).multiply(new THREE.Matrix4().compose(at, q, new THREE.Vector3(r * 0.8, r * 1.4, r * 0.8))); m.matrixWorldNeedsUpdate = true;
  }
}

// ---------- wear over many bends ----------
const wearRate = (x) => MODEL.WEAR_K * Math.pow(clamp((x - 1) / 0.2, 0, 3), 1.5); // capped: past strain 1.6 a bend wears no faster
function addCycles(dir, n, peak = 1) {
  const c = config(), A = anglesFor(dir === 'f' ? peak : -peak, state.lean, c).a;
  for (const k of LOWK) {
    if (dir === 'f') wear.disc[k] += n * wearRate(discStrain(A, k, c));
    else for (const s of [0, 1]) wear.facet[k][s] += n * wearRate(facetPress(A, k, s ? 1 : -1, c));
  }
  if (dir === 'f') wear.nf += n; else wear.nb += n;
}
let cyc = { armed: null, peak: 0 };
function trackCycle() {
  const b = state.bend;
  if (b > 0.6 || b < -0.6) { const dir = b > 0 ? 'f' : 'b'; if (cyc.armed !== dir) cyc = { armed: dir, peak: 0 }; cyc.peak = Math.max(cyc.peak, Math.abs(b)); }
  else if (Math.abs(b) < 0.15 && cyc.armed) { addCycles(cyc.armed, 1, cyc.peak); state.move = cyc.armed; cyc = { armed: null, peak: 0 }; wearChanged(); }
}
function wearChanged() { updateUI(); saveHash(); }

// ---------- text ----------
const LOWNAME = (k) => SEGS[k].label;
function causeText() {
  const t = [];
  if (state.weakCore) t.push('<b>Weak core:</b> the deep back and belly muscles do not hold the low back steady, so its lowest two levels (L4-L5 and L5-S1) bend more than the rest.');
  if (state.tightHam) t.push(`<b>Tight hamstrings:</b> the pelvis can tip forward only about ${MODEL.HAM_LIMIT}°, so the low back has to bend further to make up for it.`);
  if (state.tightHip || state.weakGlute) t.push(`<b>${state.tightHip && state.weakGlute ? 'Tight hip flexors and weak buttock muscles' : state.tightHip ? 'Tight hip flexors' : 'Weak buttock muscles'}:</b> the pelvis tips forward about ${config().tiltBase}° when standing, so the low back arches more and the small joints at the back (facet joints) press together.`);
  if (state.style === 'hips') t.push('<b>Bending from the hips</b> with a straight back: the hips do most of the bending and the low back little.');
  else if (state.load) t.push('<b>Rounded back</b>: the low back does much of the bending.');
  if (state.load) t.push('<b>Heavy box:</b> the load presses the discs and joints about twice as hard.');
  if (state.discStart) t.push('<b>Disc bulge:</b> the L4-L5 disc already bulges a little at the back, on the right.');
  if (state.narrow) t.push('<b>Narrow nerve opening:</b> bone spurs from worn facet joints narrow the openings where the L5 nerves leave the spine.');
  if (!t.length) t.push('Nothing chosen: a healthy back. Pick a weak or tight muscle, how you bend, or start with a disc bulge or a narrow nerve opening, then bend.');
  $('#cause-txt').innerHTML = t.join(' ');
}
function stageDisc(w) { return w < 0.12 ? null : w < 0.3 ? 'strained at the back' : w < 0.45 ? 'small tears in the back of the outer ring' : w < 0.75 ? 'tears in the outer ring; the disc starts to bulge backward' : 'the disc bulges backward toward the nerve root'; }
function stageFacet(w, k) { return w < 0.12 ? null : w < 0.4 ? 'cartilage starting to wear' : w < 0.6 ? 'worn cartilage (early arthritis)' : k === 0 ? 'arthritis with bone spurs that narrow the L5 nerve opening' : 'arthritis with bone spurs'; }
function wearText() {
  const out = [];
  LOWK.forEach((k) => { const s = stageDisc(wear.disc[k]); if (s) out.push(`<b>${LOWNAME(k)} disc:</b> ${s}.`); });
  LOWK.forEach((k) => { const w = Math.max(...wear.facet[k]), s = stageFacet(w, k); if (s) out.push(`<b>${LOWNAME(k)} facet joints:</b> ${s}.`); });
  const n = wear.nf + wear.nb;
  if (!out.length) out.push(n ? 'No wear: these bends stay within a healthy back\'s range.' : 'Play a movement, or skip ahead, to see what many bends do over time.');
  return out.join(' ');
}
function status() {
  const c = config(), b = state.bend, A = segAngles, H = anglesFor(state.bend, state.lean, config({ ...state, weakCore: false, weakGlute: false, tightHam: false, tightHip: false })).a;
  const parts = [];
  let worst = 0, wk = 1; for (const k of LOWK) { const s = discStrain(A, k, c); if (s > worst) { worst = s; wk = k; } }
  let fw = 0, fk = 0, fs = SIDE; for (const k of LOWK) for (const s of [-1, 1]) { const f = facetPress(A, k, s, c); if (f > fw) { fw = f; fk = k; fs = s; } }
  const lowBend = LOWK.reduce((a, k) => a + A[k].flex, 0);
  if (b > 0.08) {
    const hs = discStrain(H, wk, config({ ...state, weakCore: false, weakGlute: false, tightHam: false, tightHip: false }));
    let t = `<b>Bending forward:</b> the pelvis tips ${Math.round(tilt)}° at the hips and the low back bends ${Math.round(lowBend)}°.`;
    t += worst > 0.45 ? ` The back of the <b>${LOWNAME(wk)} disc</b> is stretched <span class="hit">(red)</span> and its soft centre is squeezed backward.` : ' The discs are hardly strained.';
    if (worst > 1.02) t += ` <span class="hit">That is past the end of a healthy back's range${state.load ? ', under a heavy load' : ''}.</span>`;
    else if (worst > 0.45) t += ' That is within a healthy back\'s range.';
    if (hs > 0.2 && worst / hs > 1.08) t += ` About ${Math.round((worst / hs - 1) * 100)}% more than with healthy muscles.`;
    const pct = Math.round(clamp(worst / 1.6, 0, 1) * 100), hp = Math.round(clamp(hs / 1.6, 0, 1) * 100);
    parts.push(`<p style="margin:0">${t}</p><div class="bm-bar" aria-hidden="true"><i style="width:${pct}%" class="${worst > 1.02 ? 'over' : ''}"></i><s style="left:${Math.round(100 / 1.6)}%"></s></div><div class="barl"><span>Strain on the back of the ${LOWNAME(wk)} disc</span><span>| end of healthy range</span></div>` + (hp !== pct ? `<div class="bm-bar ghost" aria-hidden="true"><i style="width:${hp}%"></i></div><div class="barl"><span>Same bend, healthy muscles</span></div>` : ''));
  } else if (b < -0.08 || c.tiltBase) {
    let t = b < -0.08 ? `<b>Leaning back:</b> the low back arches and the small joints at the back of each vertebra (facet joints) close.` : `<b>Standing:</b> the pelvis is tipped forward ${c.tiltBase}°, so the low back arches more than usual.`;
    t += fw > 0.5 ? ` The facet joints at <b>${LOWNAME(fk)}</b> press together <span class="hit">(red)</span>.` : '';
    if (fw > 1.02) t += ' <span class="hit">That is harder than in a healthy back.</span>';
    parts.push(`<p style="margin:0">${t}</p>`);
  } else parts.push('<p style="margin:0"><b>Standing straight.</b> Bend forward, lean back, or press Play.</p>');
  if (Math.abs(state.lean) > 0.08) parts.push(`<p>Leaning to the ${state.lean > 0 ? 'left' : 'right'} closes the openings on that side, where the nerves leave the spine.</p>`);
  if (sci.level > 0) {
    const r = sci.roots.join(' and ');
    const why = [];
    for (const [disc, ct] of Object.entries(contact)) if (ct.gapT <= 0.12) why.push(`the bulging ${segOf(disc).label} disc ${ct.gapT < -0.15 ? 'presses on' : 'touches'} the ${ct.tg.side} ${ct.tg.rootName} root`);
    if (sci.pinch >= 1) why.push(`the ${sci.pinchSide > 0 ? 'left' : 'right'} L5 root is squeezed in its narrowed opening at L5-S1`);
    parts.push(`<p><span class="hit">Sciatica:</span> ${why.join('; ')}. Pain, tingling or numbness from the ${r} root${sci.roots.length > 1 ? 's' : ''} is usually felt along the sciatic nerve in ${sci.roots.map((x) => AREA[x]).filter(Boolean).join('; and ')}. The nerve lights up down the leg.</p>`);
    if (Object.values(contact).some((x) => x.gapT <= 0.12) && b > 0.08) parts.push('<p class="small">Bending forward squeezes the soft centre further back, so the bulge presses more; this is why bending and sitting often make disc sciatica worse.</p>');
    if (sci.pinch >= 1 && b < -0.08) parts.push('<p class="small">Leaning back, and to the same side, narrows the opening further; this is why standing and walking can bring it on, and bending forward can ease it.</p>');
  } else if (Object.keys(herni).length || spurLevel(-1) > 0.05 || spurLevel(1) > 0.05) {
    parts.push(`<p class="small">${Object.keys(herni).length ? 'A disc bulges backward but does not press on a nerve in this position: try bending forward.' : ''} ${spurLevel(-1) > 0.05 || spurLevel(1) > 0.05 ? 'Bone spurs narrow the L5 nerve openings: try leaning back and to the right.' : ''}</p>`);
  }
  parts.push('<p class="review">For doctor review: the movement shares, strain, wear rates and which root is shown follow common teaching; sizes and timings are illustrative. Treatment, often strengthening the core and buttock muscles, stretching tight muscles and bending from the hips, depends on the person: your clinician will say what applies to you.</p>');
  $('#status').innerHTML = parts.join('');
}
function updateUI() {
  $('#wear-n').textContent = String(wear.nf + wear.nb);
  $('#wear-s').innerHTML = wearText();
  const b = state.bend, l = state.lean;
  $('#bend-o').textContent = Math.abs(b) < 0.02 ? 'upright' : b > 0 ? `${Math.round(b * 100)}% forward` : `${Math.round(-b * 100)}% back`;
  $('#lean-o').textContent = Math.abs(l) < 0.02 ? 'straight' : `${Math.round(Math.abs(l) * 100)}% ${l > 0 ? 'left' : 'right'}`;
  status();
}

// ---------- camera ----------
const VIEWS = { side: [-1, 0.06, 0.02], back: [0, 0.08, -1], front: [0, 0.08, 1], oblique: [-0.75, 0.3, -0.8] };
const FOCUS = { low: [() => lowCentre(), 27], hips: [() => new THREE.Vector3(0, -16, 4), 82], leg: [() => new THREE.Vector3(0, -40, 6), 150] };
// the middle of the low back as posed (between the L4-L5 and L5-S1 discs): the Low back view follows it while bending
function lowCentre() { const a = DISC[SEGS[0].disc].c.clone().applyMatrix4(midM(0)), b = DISC[SEGS[1].disc].c.clone().applyMatrix4(midM(1)); return a.lerp(b, 0.5).add(new THREE.Vector3(0, 0, -1.5)); }
let fly = null;
function fitDist(h) { const r = $('#panel').getBoundingClientRect(), H = window.innerHeight, narrow = window.innerWidth < 760, free = narrow ? Math.max(0.3, (H - r.height - 96) / H) : 0.86; const fitW = narrow ? clamp(0.95 / Math.max(0.3, camera.aspect), 1, 2.2) * 0.7 : 1; return Math.max(h / 2 / Math.tan((camera.fov * D) / 2) / free, (h / 2 / Math.tan((camera.fov * D) / 2)) * fitW); }
function flyTo(target, dir, dist, ms = 700) {
  const d = new THREE.Vector3(...(Array.isArray(dir) ? dir : dir.toArray())).normalize();
  fly = { t0: performance.now(), ms, fromT: controls.target.clone(), fromP: camera.position.clone(), toT: target.clone(), toP: target.clone().addScaledVector(d, dist) };
  schedule();
}
function stepFly(now) {
  if (!fly) return;
  const t = ss(0, 1, (now - fly.t0) / fly.ms);
  controls.target.lerpVectors(fly.fromT, fly.toT, t);
  const a = fly.fromP.clone().sub(fly.fromT), b = fly.toP.clone().sub(fly.toT), la = a.length(), lb = b.length();
  const dir = a.normalize().lerp(b.normalize(), t); if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
  camera.position.copy(controls.target).addScaledVector(dir.normalize(), la + (lb - la) * t);
  if (t >= 1) fly = null;
}
let lastView = 'side';
function focus(which, dir = VIEWS[lastView]) { const [t, h] = FOCUS[which]; flyTo(t(), dir, fitDist(h)); if (state.focus !== which) { state.focus = which; applyVisibility(); } }
// keep the low back in view while it moves
function follow() { if (state.focus !== 'low' || fly) return; const d = lowCentre().sub(controls.target); if (d.lengthSq() < 1e-6) return; controls.target.add(d); camera.position.add(d); }

// ---------- UI ----------
function setTab(t) {
  state.tab = t;
  $$('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  $$('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== t; });
  setFold(false); layout();
}
$$('[data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
function setFold(f) { $('#panel').classList.toggle('folded', f); $('#fold').setAttribute('aria-expanded', String(!f)); $('#fold').textContent = f ? '▴' : '▾'; layout(); }
$('#fold').addEventListener('click', () => setFold(!$('#panel').classList.contains('folded')));
function syncCauseUI() {
  for (const b of $$('[data-c]')) b.setAttribute('aria-pressed', String(!!state[b.dataset.c]));
  $$('[data-style]').forEach((x) => x.classList.toggle('on', x.dataset.style === state.style));
  causeText();
}
$$('[data-c]').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.c; state[k] = !state[k]; syncCauseUI(); applyVisibility(); onPose();
  // show where it acts
  if (state[k]) {
    if (k === 'tightHam') focus('hips', VIEWS.side);
    else if (k === 'weakGlute' || k === 'tightHip') focus('hips', VIEWS.oblique);
    else if (k === 'narrow') { focus('low', VIEWS.oblique); toast('Lean back and to the right to see the L5 root pinched'); }
    else if (k === 'discStart') { focus('low', VIEWS.side); toast('Bend forward to see the disc press on the nerve'); }
    else if (k === 'weakCore' || k === 'load') focus('low', VIEWS.side);
  }
}));
$$('[data-style]').forEach((b) => b.addEventListener('click', () => { state.style = b.dataset.style; syncCauseUI(); onPose(); }));
$('#bend').addEventListener('input', (e) => { stopPlay(); state.bend = +e.target.value; trackCycle(); onPose(); });
$('#lean').addEventListener('input', (e) => { state.lean = +e.target.value; onPose(); });
$('#straight').addEventListener('click', () => { stopPlay(); state.bend = 0; state.lean = 0; $('#bend').value = '0'; $('#lean').value = '0'; trackCycle(); onPose(); });
function startPlay(dir) { if (state.play === dir) { stopPlay(); return; } stopPlay(); state.play = dir; state.move = dir; state.playT0 = performance.now(); const b = $(dir === 'f' ? '#play-fwd' : '#play-back'); b.setAttribute('aria-pressed', 'true'); b.textContent = 'Stop'; schedule(); }
function stopPlay() { if (!state.play) return; state.play = null; $('#play-fwd').setAttribute('aria-pressed', 'false'); $('#play-back').setAttribute('aria-pressed', 'false'); $('#play-fwd').textContent = 'Play: bend forward'; $('#play-back').textContent = 'Play: lean back'; saveHash(); }
$('#play-fwd').addEventListener('click', () => startPlay('f'));
$('#play-back').addEventListener('click', () => startPlay('b'));
$('#skip').addEventListener('click', () => { addCycles(state.move, 250); toast(`250 more ${state.move === 'f' ? 'forward bends' : 'leans back'} added`); onPose(); wearChanged(); });
$('#wear-reset').addEventListener('click', () => { wear.disc.fill(0); wear.facet.forEach((x) => x.fill(0)); wear.nf = wear.nb = 0; onPose(); wearChanged(); });
function onPose() { pose(); updateUI(); saveHash(); }

function applyVisibility() {
  const xr = state.xray;
  for (const [id, mesh] of Object.entries(meshes)) {
    const k = mesh.userData.kind; let vis = true;
    if (k === 'nerve') vis = state.nerves;
    if (k === 'ligament') vis = false;
    if (mesh.userData.leg && !mesh.userData.mus) vis = vis && state.legs;
    if (mesh.userData.mus) vis = (state.allMus || (state.muscles && chosen(mesh.userData.mus))) && (state.legs || !mesh.userData.leg);
    mesh.visible = vis;
    const m = mesh.material; let op = 1;
    if (k === 'bone' && xr && !mesh.userData.leg) op = /hip_bone|sacrum|coccyx/.test(id) ? 0.18 : 0.28;
    // the Low back view looks past the hip bones
    else if (/hip_bone/.test(id) && state.focus === 'low') op = 0.22;
    if (k === 'spinaldisc' && LOWK.some((x) => SEGS[x].disc === id)) op = 0.82;
    if (mesh.userData.mus) op = /^(psoas|iliacus|erector_spinae|deep_back_muscles)$/.test(id) ? 0.5 : 0.62;
    if (op < 1) { m.alphaHash = false; m.transparent = true; m.depthWrite = false; m.opacity = op; } else { m.alphaHash = true; m.transparent = false; m.depthWrite = true; m.opacity = 1; }
    m.needsUpdate = true;
  }
  for (const o of skinned) if (o.stale && o.mesh.visible) skinOne(o);
  musPainted.clear();
  schedule();
}
const TOG = { 't-muscles': 'muscles', 't-allmus': 'allMus', 't-nerves': 'nerves', 't-legs': 'legs', 't-labels': 'labels', 't-xray': 'xray' };
for (const [id, k] of Object.entries(TOG)) $(`#${id}`).addEventListener('click', () => { state[k] = !state[k]; $(`#${id}`).setAttribute('aria-pressed', String(state[k])); applyVisibility(); pose(); saveHash(); });
$$('[data-view]').forEach((b) => b.addEventListener('click', () => { lastView = b.dataset.view; const dist = camera.position.distanceTo(controls.target); flyTo(controls.target.clone(), VIEWS[lastView], dist); }));
$$('[data-focus]').forEach((b) => b.addEventListener('click', () => focus(b.dataset.focus)));
$('#share').addEventListener('click', async () => { saveHash(true); try { await navigator.clipboard.writeText(location.href); toast('Link copied: it opens these causes, this bend and the bends so far'); } catch { toast('Copy the address bar to share this view'); } });
$('#snap').addEventListener('click', () => { render(); canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'back-pain-sciatica.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); });
let toastT = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2800); }

// tap a bone or disc to name it
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = tapStart(e); });
canvas.addEventListener('pointerup', (e) => {
  if (!isTap(down, e)) return;
  const h = fingerPick(e.clientX, e.clientY, down.touch, (x, y) => {
    const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    for (const o of skinned) if (o.dirty && o.disc) { o.mesh.geometry.boundsTree.refit(); o.dirty = false; }
    return ray.intersectObjects(pickable.filter((m) => m.visible), false)[0] || null;
  })?.hit;
  if (!h) return;
  const { id, kind } = h.object.userData;
  if (kind === 'spinaldisc') { const sg = segOf(id); const k = sg.k; toast(`${sg.label} disc` + (k < 5 ? `: ${stageDisc(wear.disc[k]) || 'healthy'}` : '')); }
  else toast(id === 'coccyx' ? 'Tailbone (coccyx)' : /hip_bone/.test(id) ? `${id.startsWith('right') ? 'Right' : 'Left'} hip bone` : id === 'sacrum' ? 'Sacrum' : `${NAME(id)} vertebra`);
});

// ---------- labels ----------
const labelEl = $('#labels'), lbPool = [];
const viewsEl = document.querySelector('.mv-views');
const V3 = new THREE.Vector3();
function lbl(i) { while (lbPool.length <= i) { const s = document.createElement('span'); s.className = 'lb'; labelEl.appendChild(s); lbPool.push(s); } return lbPool[i]; }
// a point on a posed mesh: the average of some of its vertices near a rest-pose point
const anchors = {};
function anchor(id, near) {
  const key = `${id}:${near.toArray().join(',')}`;
  if (!anchors[key]) { const P = meshes[id].geometry.attributes.position.array, o = skinned.find((x) => x.mesh === meshes[id]), R = o ? o.rest : P, list = []; let best = []; for (let i = 0; i < R.length / 3; i++) { const d = V3.fromArray(R, i * 3).distanceToSquared(near); best.push([d, i]); } best.sort((a, b) => a[0] - b[0]); for (const [, i] of best.slice(0, 12)) list.push(i); anchors[key] = list; }
  const P = meshes[id].geometry.attributes.position.array, out = new THREE.Vector3(); for (const i of anchors[key]) out.add(V3.fromArray(P, i * 3)); return out.divideScalar(anchors[key].length).applyMatrix4(meshes[id].matrixWorld);
}
function placeLabels() {
  const W = canvas.clientWidth, H = canvas.clientHeight, topLimit = viewsEl.getBoundingClientRect().bottom + 4;
  let n = 0; const placed = [];
  const put = (p, text, cls = '') => {
    if (!state.labels || !p) return;
    const q = p.clone().project(camera); if (q.z > 1 || Math.abs(q.x) > 1.02 || Math.abs(q.y) > 1.02) return;
    const x = (q.x + 1) * W / 2, y = (1 - q.y) * H / 2; if (y < topLimit) return;
    if (placed.some((o) => Math.abs(o.x - x) < 70 && Math.abs(o.y - y) < 16)) return;
    placed.push({ x, y }); const el = lbl(n++); el.textContent = text; el.className = `lb ${cls}`; el.style.display = ''; el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  };
  const c = config();
  // what is happening first (they win when labels would overlap)
  if (sci.level > 0) {
    const pressed = Object.values(contact).find((x) => x.gapT <= 0.12);
    if (hotAt) put(hotAt.clone().add(new THREE.Vector3(0, 2.6, 0)), pressed ? `${pressed.tg.rootName} nerve pressed here` : 'L5 nerve pinched here', 'nerve big');
    const side = sci.pinch >= 1 && !Object.values(contact).some((x) => x.gapT <= 0.12) ? sci.pinchSide : SIDE, pre = side < 0 ? 'R_' : 'L_';
    if (state.legs && state.nerves) {
      if (sci.roots.includes('L5')) put(anchor(`${pre}common_fibular_nerve`, new THREE.Vector3(side * 9.5, -75, 5)), 'Felt here (L5)', 'nerve');
      if (sci.roots.includes('S1')) put(anchor(`${pre}tibial_nerve`, new THREE.Vector3(side * 7, -72, 1)), 'Felt here (S1)', 'nerve');
      put(anchor(`${pre}sciatic_nerve`, new THREE.Vector3(side * 8.3, -28, 0.4)), 'Sciatic nerve', 'nerve');
    }
  }
  let worst = 0, wk = 1; for (const k of LOWK) { const s = discStrain(segAngles, k, c) + wear.disc[k]; if (s > worst) { worst = s; wk = k; } }
  if (worst > 0.5) { const d = DISC[SEGS[wk].disc]; put(d.c.clone().addScaledVector(d.f, -d.rAt(Math.PI) - 1.2).applyMatrix4(midM(wk)).add(new THREE.Vector3(-3.5, 0, 0)), `${LOWNAME(wk)} disc`, 'hot'); }
  let fw = 0, fk = 0; for (const k of LOWK) for (const s of [-1, 1]) { const f = facetPress(segAngles, k, s, c) + Math.max(...wear.facet[k]); if (f > fw) { fw = f; fk = k; } }
  if (fw > 0.6) { const d = DISC[SEGS[fk].disc]; put(d.c.clone().addScaledVector(d.f, -d.rAt(Math.PI) - 3.6).addScaledVector(d.n, 1).applyMatrix4(midM(fk)).add(new THREE.Vector3(-4, 0, 0)), 'Facet joints', 'hot'); }
  // weak and tight muscles
  const mlab = [['weakCore', 'deep_back_muscles', new THREE.Vector3(-3, 6, -3.5), 'Weak core'], ['weakGlute', 'R_gluteus_maximus', new THREE.Vector3(-10, -12, -5), 'Weak buttock muscles'],
    ['tightHam', 'R_biceps_femoris', new THREE.Vector3(-9.6, -36, -1.5), 'Tight hamstrings'], ['tightHip', 'psoas', new THREE.Vector3(-6, -8, 6), 'Tight hip flexors']];
  for (const [k, id, near, t] of mlab) if (state[k] && meshes[id]?.visible) put(anchor(id, near), t, k.startsWith('weak') ? 'weak' : 'tight');
  // vertebra names
  for (const k of [1, 2, 3, 4, 5]) { const d = DISC[SEGS[k - 1].disc]; put(nodes[k].clone().addScaledVector(new THREE.Vector3(0, 0, 1), d.rAt(0) + 1.2).applyMatrix4(M[k]), NAME(V[k])); }
  put(new THREE.Vector3(0, -6, 4.5).applyMatrix4(M[0]), 'Sacrum');
  for (let i = n; i < lbPool.length; i++) lbPool[i].style.display = 'none';
}

// ---------- share state in the address (#…) ----------
let hashT = 0;
function saveHash(now) {
  const f = () => {
    const q = new URLSearchParams();
    if (Math.abs(state.bend) > 0.001) q.set('b', state.bend.toFixed(2));
    if (Math.abs(state.lean) > 0.001) q.set('l', state.lean.toFixed(2));
    const cs = CAUSES.filter((k) => state[k]); if (cs.length) q.set('c', cs.join('.'));
    if (state.style !== 'round') q.set('st', state.style);
    if (wear.nf) q.set('nf', wear.nf); if (wear.nb) q.set('nb', wear.nb);
    if (state.move !== 'f') q.set('mv', state.move);
    if (state.xray) q.set('x', '1'); if (state.allMus) q.set('am', '1'); if (!state.legs) q.set('leg', '0'); if (!state.labels) q.set('lab', '0'); if (!state.nerves) q.set('nrv', '0');
    if (state.play) q.set('play', state.play);
    const s = q.toString(); history.replaceState(null, '', s ? `#${s}` : location.pathname + location.search);
  };
  clearTimeout(hashT); if (now) f(); else hashT = setTimeout(f, 250);
}
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  state.bend = clamp(+q.get('b') || 0, -1, 1); state.lean = clamp(+q.get('l') || 0, -1, 1);
  for (const k of (q.get('c') || '').split('.')) if (CAUSES.includes(k)) state[k] = true;
  if (q.get('st') === 'hips') state.style = 'hips';
  state.move = q.get('mv') === 'b' ? 'b' : 'f';
  state.xray = q.get('x') === '1'; state.allMus = q.get('am') === '1'; state.legs = q.get('leg') !== '0'; state.labels = q.get('lab') !== '0'; state.nerves = q.get('nrv') !== '0';
  // the bends so far are replayed with these causes
  const nf = Math.min(100000, Math.max(0, Math.round(+q.get('nf') || 0))), nb = Math.min(100000, Math.max(0, Math.round(+q.get('nb') || 0)));
  if (nf) addCycles('f', nf); if (nb) addCycles('b', nb);
  return { play: ['f', 'b'].includes(q.get('play')) ? q.get('play') : null };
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
let lastStatus = 0;
function frame(now) {
  raf = 0;
  if (state.play) {
    const t = (now - state.playT0) / 1000, v = 0.5 * (1 - Math.cos(t * 1.5));
    state.bend = state.play === 'f' ? v : -v; $('#bend').value = String(state.bend);
    trackCycle(); pose();
    if (now - lastStatus > 120) { updateUI(); lastStatus = now; }
  }
  paintLegNerves(now);
  stepFly(now); follow();
  const moving = controls.update();
  render(); if (nodes.length) placeLabels();
  if (fly || state.play || moving || sci.level > 0) schedule();
}
controls.addEventListener('change', schedule);

// ---------- start ----------
(async () => {
  try {
    const data = await load();
    build(data);
    const h = readHash();
    for (const [id, k] of Object.entries(TOG)) $(`#${id}`).setAttribute('aria-pressed', String(state[k]));
    $('#bend').value = String(state.bend); $('#lean').value = String(state.lean);
    syncCauseUI(); applyVisibility();
    pose(); updateUI();
    layout();
    const t = FOCUS.hips[0](), hh = FOCUS.hips[1]; state.focus = 'hips'; camera.position.copy(t).addScaledVector(new THREE.Vector3(...VIEWS.side).normalize(), fitDist(hh)); controls.target.copy(t);
    if (h.play) startPlay(h.play);
    $('#loading').classList.add('done');
    initEmbed({ name: 'back-move' });
    window.__back = { state, wear, config, anglesFor, segAngles: () => segAngles, sci: () => sci, contact, onPose, addCycles, focus, flyTo, VIEWS, FOCUS, camera, controls, setTab, applyVisibility, syncCauseUI, meshes, facets, hip, M, updateUI, startPlay, stopPlay };
    schedule();
  } catch (err) {
    console.error(err); $('#loading').textContent = 'Could not load the spine and legs. Please reload the page.';
  }
})();

mountChat({
  extraContext: () => {
    const cs = { weakCore: 'weak core muscles', weakGlute: 'weak buttock muscles', tightHam: 'tight hamstrings', tightHip: 'tight hip flexors', load: 'lifting a heavy box', discStart: 'starting with an L4-L5 disc bulge', narrow: 'a narrowed L5 nerve opening (bone spurs)' };
    const on = CAUSES.filter((k) => state[k]).map((k) => cs[k]);
    return [`Back Pain and Sciatica page: causes chosen: ${on.length ? on.join(', ') : 'none (healthy back)'}; bending ${state.style === 'hips' ? 'from the hips' : 'with a rounded back'}; bend ${$('#bend-o').textContent}, lean ${$('#lean-o').textContent}; bends so far ${wear.nf + wear.nb}.`,
      `Shown now: ${$('#status').textContent.replace(/\s+/g, ' ').trim()}`, `Wear: ${$('#wear-s').textContent.replace(/\s+/g, ' ').trim()}`];
  },
  suggestions: () => ['Why do tight hamstrings strain the low back?', 'What is sciatica, in simple words?', 'Which exercises help a weak core?', 'How should I lift a heavy box safely?'],
});
