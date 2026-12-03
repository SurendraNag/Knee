// Liver Fibrosis page (liver.html): one slider moves a 3D liver from healthy (F0) through mild, significant and
// advanced fibrosis (F1-F3) to cirrhosis (F4), and each stage has a range of its own (early, middle, late). The 3D liver
// stays smooth until F3, as a real liver does, then turns firm and lumpy (regenerative nodules between scar bands), the
// right lobe shrinks, the caudate lobe grows and, late in F4, the spleen enlarges. A microscope inset shows what happens
// inside the lobules at every stage, with the scar pattern of the chosen cause (zone 3 "chicken-wire" for fatty liver or
// alcohol, portal for hepatitis B or C). The panel shows the typical test ranges for the stage (liver stiffness in kPa,
// FIB-4, ELF) and, for clinicians, METAVIR, NASH CRN, Ishak and Laennec equivalents.
// Data: public/liver/ (cut from the whole-body BodyParts3D packs, see scripts/build-liver.mjs). Frame: cm, centred on
// the liver, +X = the body's left, +Y up, +Z front. Nodule size, lobe changes and spleen size are illustrative.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { APP_VERSION } from './version.js';
import { lockPageZoom } from './touch.js';
import { mountChat } from './chat.js';
import { STAGES, CAUSES, HISTO, LSM, lsmBand, LSM_ZONES, BAVENO, FIB4, ELF, TYPICAL_ZONE, SOURCES, within } from './liver-stages.js';
import './style.css';
import './spine-move.css';
import './liver.css';
lockPageZoom();

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#version').textContent = `v${APP_VERSION}`;
const QS = new URLSearchParams(location.search);
const PATIENT = QS.get('patient') === '1';
document.documentElement.classList.toggle('patient', PATIENT);

// ---------- state: v = 0..99.9 along the whole scale; 20 per stage ----------
const state = {
  v: clamp(parseFloat(QS.get('s') ?? '0') || 0, 0, 99.9),
  cause: CAUSES[QS.get('cause')] ? QS.get('cause') : 'masld',
  spleen: true, inside: false, labels: true, micro: true, tab: 'stage',
};
const stageOf = (v) => Math.min(4, Math.floor(v / 20));
const tOf = (v) => (v - stageOf(v) * 20) / 20;

// ---------- renderer / scene ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
const camera = new THREE.PerspectiveCamera(30, 1, 1, 800);
const rig = new THREE.Group(); camera.add(rig); scene.add(camera);
const key = new THREE.DirectionalLight(0xfff1e0, 2.2); key.position.set(-12, 14, 10); rig.add(key);
const fill = new THREE.DirectionalLight(0xdbe8ff, 0.6); fill.position.set(14, 2, 8); rig.add(fill);
const rimL = new THREE.DirectionalLight(0xcfe0ff, 1.2); rimL.position.set(4, 10, -16); rig.add(rimL);
for (const l of [key, fill, rimL]) { l.target.position.set(0, 0, -60); rig.add(l.target); }
scene.add(new THREE.HemisphereLight(0x9fb4cc, 0x2a2018, 0.35));
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 12; controls.maxDistance = 160;
controls.screenSpacePanning = true; controls.zoomToCursor = true;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
const TARGET = new THREE.Vector3(0, 0, 0);
const VIEWS = {
  front: [0.0, 0.12, 1], under: [0.05, -0.85, 0.55], right: [-1, 0.1, 0.15], back: [0.1, 0.15, -1],
};
let anim = null;
function view(name, instant) {
  const tall = innerWidth < innerHeight, d = new THREE.Vector3(...VIEWS[name]).normalize(), dist = tall ? 74 : 58;
  // portrait: the panel covers the lower half, so the liver sits higher; landscape: right of the panel
  const t = TARGET.clone().add(tall ? new THREE.Vector3(0, -9, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0) : new THREE.Vector3(innerWidth > 1000 ? -4 : 0, 0, 0));
  if (!tall) { const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(); t.copy(TARGET).addScaledVector(right, innerWidth > 1000 ? -4 : 0); }
  else { const up = new THREE.Vector3(0, 1, 0); const r = new THREE.Vector3().crossVectors(up, d).normalize(); const u = new THREE.Vector3().crossVectors(d, r).normalize(); t.copy(TARGET).addScaledVector(u, -9); }
  const to = { p: t.clone().add(d.multiplyScalar(dist)), t };
  if (instant) { camera.position.copy(to.p); controls.target.copy(to.t); return; }
  anim = { from: { p: camera.position.clone(), t: controls.target.clone() }, to, t0: performance.now() };
  $$('.mv-views [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w < h ? 42 : 30; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- the liver's surface: cellular noise for nodules and scar bands ----------
// uS: 0..5 along the scale (stage + position in it); uCell: nodule size in cm; uFat: how yellow (fatty liver)
const U = { uS: { value: 0 }, uCell: { value: 0.9 }, uFat: { value: 0 }, uCaud: { value: new THREE.Vector3() } };
const NOISE = /* glsl */`
vec3 lvHash(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
// x: distance to the nearest cell centre, y: to the second nearest (cell units)
vec2 lvCells(vec3 p) {
  vec3 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z)), o = g + 0.15 + 0.7 * lvHash(i + g) - f; float d = dot(o, o);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return vec2(sqrt(d1), sqrt(d2));
}
float lvSmooth(float a, float b, float x) { return smoothstep(a, b, x); }
// nodule height (0 in a scar band .. 1 in the middle of a nodule) and scar weight
vec2 lvSurface(vec3 p, float s, float cell) {
  vec2 c = lvCells(p / cell); float e = c.y - c.x;
  float nod = lvSmooth(3.2, 4.3, s);                                   // nodules form from late F3 through F4
  float band = mix(0.06, 0.18, lvSmooth(4.0, 5.0, s));                  // scar bands widen through F4
  float h = smoothstep(0.0, band + 0.25, e);
  vec2 c2 = lvCells(p / (cell * 0.38) + 7.3);                         // fine unevenness, from F3
  float fine = 1.0 - smoothstep(0.0, 0.9, c2.x);
  float hh = nod * h + 0.35 * lvSmooth(2.4, 3.6, s) * fine;
  float scar = nod * (1.0 - smoothstep(0.0, band, e));
  return vec2(hh, scar);
}
// lobe changes in cirrhosis: the right lobe shrinks, the caudate lobe grows (one smooth field, so no seams open)
vec3 lvMorph(vec3 p, float s) {
  float m = lvSmooth(4.0, 5.0, s);
  vec3 a = vec3(-3.0, 0.0, 0.0);
  p = mix(p, a + (p - a) * vec3(0.86, 0.9, 0.9), m * smoothstep(-2.0, -9.0, p.x));
  vec3 d = p - uCaud; p += d * 0.28 * m * exp(-dot(d, d) / 16.0);
  return p;
}
`;
function liverMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, transparent: true, opacity: 1 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'uniform float uS; uniform float uCell; uniform vec3 uCaud;\nattribute vec3 aDir;\nvarying vec3 vObj;\n' + NOISE + sh.vertexShader
      .replace('#include <begin_vertex>', `vec3 transformed = lvMorph(position + aDir * 0.1, uS); // 1 mm outward closes the hairline gaps between segments
        vec2 sf = lvSurface(position, uS, uCell);
        transformed += aDir * (sf.x - 0.5) * (0.24 * lvSmooth(3.2, 4.6, uS) + 0.05 * lvSmooth(2.4, 3.6, uS)) * (uCell / 0.9);
        vObj = position;`);
    sh.fragmentShader = 'uniform float uS; uniform float uCell; uniform float uFat; uniform vec3 uCaud;\nvarying vec3 vObj;\n' + NOISE + `
      vec3 lvPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
        vec3 vSigmaX = normalize(dFdx(surf_pos)), vSigmaY = normalize(dFdy(surf_pos)), vN = surf_norm;
        vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX); float fDet = dot(vSigmaX, R1) * faceDirection;
        vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2); return normalize(abs(fDet) * surf_norm - vGrad);
      }
    ` + sh.fragmentShader
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        vec2 sf = lvSurface(vObj, uS, uCell);
        vec3 healthy = vec3(0.17, 0.035, 0.022), fatty = vec3(0.36, 0.17, 0.06), firm = vec3(0.28, 0.10, 0.045), scarC = vec3(0.46, 0.36, 0.28);
        vec3 base = mix(healthy, fatty, uFat);
        base = mix(base, firm, 0.55 * lvSmooth(2.5, 4.8, uS));
        base *= 0.82 + 0.18 * sf.x * lvSmooth(3.2, 4.4, uS);
        base = mix(base, scarC, 0.6 * sf.y);
        vec4 diffuseColor = vec4(base, opacity);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float hb = sf.x * (0.9 * lvSmooth(3.2, 4.6, uS) + 0.1 * lvSmooth(2.4, 3.6, uS)) * (0.9 / uCell);
          normal = lvPerturb(-vViewPosition, normal, vec2(dFdx(hb), dFdy(hb)), faceDirection); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.62, 0.6 * lvSmooth(2.5, 4.5, uS) + 0.3 * sf.y);`);
  };
  return mat;
}
const plain = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 0.2, ...o });
const MATS = {
  gallbladder: plain(0x4f7a3a, { roughness: 0.35, clearcoat: 0.6 }),
  spleen: plain(0x6b2236, { roughness: 0.45 }),
  portal: plain(0x5a6fb0), hepvein: plain(0x3b4f9a), ivc: plain(0x3b4f9a),
};

// ---------- load ----------
const groups = {}; let liverMat, liverBox = new THREE.Box3(), spleenC = new THREE.Vector3(), centres = {};
async function load() {
  const base = import.meta.env.BASE_URL;
  const [man, raw] = await Promise.all([fetch(`${base}liver/manifest.json`).then((r) => r.json()), fetch(`${base}liver/liver.dat`).then((r) => r.arrayBuffer())]);
  let bin = raw; const u8 = new Uint8Array(raw, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) bin = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  liverMat = liverMaterial();
  const geos = [];
  for (const m of man.meshes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin.slice(m.pos, m.pos + m.nv * 12)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin.slice(m.nrm, m.nrm + m.nv * 3)), 3, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(bin.slice(m.idx, m.idx + m.nt * 12)), 1));
    g.computeBoundingSphere();
    geos.push({ m, g });
  }
  // the liver's segments are separate meshes: one direction per position (averaged over all of them) keeps the
  // surface closed when the nodules push it in and out
  const liverParts = geos.filter(({ m }) => m.group === 'liver' || m.group === 'caudate');
  const acc = new Map(), keyOf = (x, y, z) => `${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)}`;
  for (const { g } of liverParts) {
    const p = g.attributes.position.array, n = g.attributes.normal;
    for (let i = 0; i < p.length / 3; i++) {
      const k = keyOf(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); let a = acc.get(k); if (!a) acc.set(k, (a = [0, 0, 0]));
      a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
    }
  }
  for (const { g } of liverParts) {
    const p = g.attributes.position.array, dir = new Float32Array(p.length);
    for (let i = 0; i < p.length / 3; i++) {
      const a = acc.get(keyOf(p[i * 3], p[i * 3 + 1], p[i * 3 + 2])), l = Math.hypot(a[0], a[1], a[2]) || 1;
      dir[i * 3] = a[0] / l; dir[i * 3 + 1] = a[1] / l; dir[i * 3 + 2] = a[2] / l;
    }
    g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3)); g.setAttribute('normal', new THREE.BufferAttribute(dir.slice(), 3));
    g.computeBoundingBox(); liverBox.union(g.boundingBox);
  }
  for (const { m, g } of geos) {
    const grp = m.group === 'caudate' ? 'liver' : m.group;
    const mesh = new THREE.Mesh(g, grp === 'liver' ? liverMat : MATS[grp]);
    mesh.name = m.name; mesh.userData.group = grp;
    if (!groups[grp]) { groups[grp] = new THREE.Group(); groups[grp].name = grp; scene.add(groups[grp]); }
    groups[grp].add(mesh);
    g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3());
    if (m.group === 'caudate') { U.uCaud.value.copy(c); centres.caudate = c; }
    if (m.group === 'gallbladder') centres.gallbladder = c;
  }
  new THREE.Box3().setFromObject(groups.spleen).getCenter(spleenC);
  centres.spleen = spleenC.clone();
  // spleen scales about its own centre
  groups.spleen.position.copy(spleenC); for (const c of groups.spleen.children) c.position.sub(spleenC);
  for (const k of ['portal', 'hepvein', 'ivc']) for (const c of groups[k].children) c.renderOrder = 0;
  centres.right = new THREE.Vector3(liverBox.min.x + 0.25 * (liverBox.max.x - liverBox.min.x), liverBox.min.y + 0.45 * (liverBox.max.y - liverBox.min.y), liverBox.max.z - 3);
  centres.left = new THREE.Vector3(liverBox.min.x + 0.82 * (liverBox.max.x - liverBox.min.x), liverBox.min.y + 0.62 * (liverBox.max.y - liverBox.min.y), liverBox.max.z - 5);
}

// ---------- labels ----------
const LABELS = [
  { id: 'right', text: 'Right lobe' }, { id: 'left', text: 'Left lobe' }, { id: 'caudate', text: 'Caudate lobe', when: () => view.cur === 'under' || view.cur === 'back' },
  { id: 'gallbladder', text: 'Gallbladder' }, { id: 'spleen', text: 'Spleen', when: () => state.spleen },
];
function placeLabels() {
  const box = $('#labels');
  if (!state.labels) { box.innerHTML = ''; return; }
  const w = innerWidth, h = innerHeight, v = new THREE.Vector3(); let html = '';
  for (const l of LABELS) {
    const c = centres[l.id]; if (!c || (l.when && !l.when())) continue;
    v.copy(c); if (l.id === 'spleen') v.copy(spleenC); v.project(camera);
    if (v.z > 1) continue;
    const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
    const cls = l.id === 'caudate' && state.v >= 80 ? 'lb hit' : 'lb';
    html += `<span class="${cls}" style="transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-50%)">${esc(l.text)}${l.id === 'caudate' && state.v >= 80 ? ' (grows)' : l.id === 'right' && state.v >= 80 ? ' (shrinks)' : l.id === 'spleen' && state.v >= 88 ? ' (enlarged)' : ''}</span>`;
  }
  box.innerHTML = html;
}

// ---------- microscope inset: a few liver lobules, drawn for the stage and the cause ----------
const mic = $('#micro-c'), mg = mic.getContext('2d');
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function drawMicro() {
  const dpr = Math.min(devicePixelRatio, 2), W = mic.clientWidth, H = mic.clientHeight;
  if (!W) return;
  if (mic.width !== Math.round(W * dpr)) { mic.width = Math.round(W * dpr); mic.height = Math.round(H * dpr); }
  const g = mg; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const v = state.v, s = v / 20, zone3 = CAUSES[state.cause].pattern === 'zone3';
  const R = W / 3.4; // lobule radius (centre to corner)
  // hexagonal lobule centres; portal tracts at the corners
  const lob = [], portal = new Map();
  for (let row = -2; row <= 3; row++) for (let col = -2; col <= 3; col++) {
    const x = col * R * 1.5 + W * 0.18, y = row * R * Math.sqrt(3) + (col & 1 ? R * Math.sqrt(3) / 2 : 0) + H * 0.12;
    lob.push({ x, y });
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, px = x + R * Math.cos(a), py = y + R * Math.sin(a); portal.set(`${Math.round(px)},${Math.round(py)}`, { x: px, y: py }); }
  }
  const P = [...portal.values()];
  // background: liver cells (pink), plates radiating from each central vein
  g.fillStyle = '#e6a6b4'; g.fillRect(0, 0, W, H);
  const r = rng(7);
  g.strokeStyle = 'rgba(176,82,112,0.35)'; g.lineWidth = 1;
  for (const L of lob) for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2 + r() * 0.2; g.beginPath(); g.moveTo(L.x + 5 * Math.cos(a), L.y + 5 * Math.sin(a)); g.lineTo(L.x + R * 0.95 * Math.cos(a), L.y + R * 0.95 * Math.sin(a)); g.stroke(); }
  // fat droplets (fatty liver): white holes, fewer in cirrhosis ("burnt-out")
  if (zone3) {
    const rf = rng(11), n = Math.round(90 * (1 - 0.6 * ss(4, 5, s)));
    g.fillStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < n; i++) { const L = lob[Math.floor(rf() * lob.length)], a = rf() * 6.283, d = R * (0.2 + 0.5 * rf()); g.beginPath(); g.arc(L.x + d * Math.cos(a), L.y + d * Math.sin(a), 2 + 3 * rf(), 0, 6.283); g.fill(); }
  }
  const SCAR = 'rgba(52,96,196,0.88)', scarW = (x) => Math.max(0, x);
  g.lineCap = 'round';
  const line = (a, b, w, wob = 0.12, seed = 1) => {
    if (w <= 0.05) return; const rr = rng(seed), mx = (a.x + b.x) / 2 + (rr() - 0.5) * wob * R, my = (a.y + b.y) / 2 + (rr() - 0.5) * wob * R;
    g.strokeStyle = SCAR; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mx, my, b.x, b.y); g.stroke();
  };
  const f1 = ss(1, 2, s), f2 = ss(2, 3, s), f3 = ss(3, 4, s), f4 = ss(4, 5, s);
  if (s < 4) {
    // zone 3 (fatty liver / alcohol): fine "chicken-wire" around the central veins, from F1
    if (zone3) {
      const rz = rng(3); g.strokeStyle = 'rgba(52,96,196,0.75)';
      for (const L of lob) for (let k = 0; k < 14; k++) {
        const a = rz() * 6.283, d0 = 6, d1 = R * (0.18 + 0.35 * ss(1, 2.6, s) * rz());
        g.lineWidth = 0.6 + 1.2 * ss(1.4, 2, s); if (s < 1) continue;
        g.beginPath(); g.moveTo(L.x + d0 * Math.cos(a), L.y + d0 * Math.sin(a)); g.lineTo(L.x + d1 * Math.cos(a + 0.3), L.y + d1 * Math.sin(a + 0.3)); g.stroke();
      }
    }
    // portal tracts: grow into scar (hepatitis from F1, fatty liver from F2), then spikes (septa), then bridges
    const grow = zone3 ? f2 : f1;
    for (const p of P) { g.fillStyle = SCAR; g.beginPath(); g.arc(p.x, p.y, 4 + 7 * grow + 3 * f2, 0, 6.283); g.fill(); }
    // septa along lobule edges: a few short spikes at F2, full bridges between portal tracts at F3
    const rs = rng(5);
    for (const L of lob) for (let k = 0; k < 6; k++) {
      const a0 = k * Math.PI / 3, a1 = (k + 1) * Math.PI / 3, A = { x: L.x + R * Math.cos(a0), y: L.y + R * Math.sin(a0) }, B = { x: L.x + R * Math.cos(a1), y: L.y + R * Math.sin(a1) };
      const pick = rs(), len = clamp(f2 * 0.5 * (pick < 0.45 ? 1 : 0) + f3 * (pick < 0.85 ? 1 : 0.4), 0, 1);
      if (len > 0.02) line(A, { x: A.x + (B.x - A.x) * len, y: A.y + (B.y - A.y) * len }, 1.5 + 2.5 * f3, 0.1, k + 31 * Math.round(L.x));
      if (f3 > 0.3 && rs() < 0.25) line(A, L, 1.5 + 2 * f3, 0.15, k * 7 + 3); // portal-to-central bridge
    }
    // central veins
    for (const L of lob) { g.fillStyle = '#fbeef2'; g.beginPath(); g.arc(L.x, L.y, 5.5, 0, 6.283); g.fill(); g.strokeStyle = zone3 && s > 1 ? SCAR : 'rgba(150,60,90,0.6)'; g.lineWidth = zone3 && s > 1 ? 1.5 + 2 * f2 : 1; g.stroke(); }
    // portal triad dots (artery, vein, bile duct) on top
    for (const p of P) { g.fillStyle = '#c23b3b'; g.beginPath(); g.arc(p.x - 2.5, p.y - 1, 1.6, 0, 6.283); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(p.x + 2, p.y - 1.5, 2.2, 0, 6.283); g.fill(); g.fillStyle = '#3d9a5a'; g.beginPath(); g.arc(p.x, p.y + 2.5, 1.4, 0, 6.283); g.fill(); }
  } else {
    // cirrhosis: nodules of regrowing cells ringed by scar (a Voronoi pattern); smaller nodules in fatty liver/alcohol
    const rn = rng(17), cell = zone3 ? R * 0.55 : R * 0.95, pts = [];
    for (let y = -cell; y < H + cell; y += cell * 0.87) for (let x = -cell; x < W + cell; x += cell) pts.push([x + (rn() - 0.5) * cell * 0.7 + ((Math.round(y / cell) & 1) ? cell / 2 : 0), y + (rn() - 0.5) * cell * 0.6]);
    const k = 2, w = Math.ceil(W / k), h = Math.ceil(H / k), img = g.createImageData(w, h), band = (2.2 + 4.5 * f4) / k;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let d1 = 1e9, d2 = 1e9, n = 0;
      for (let q = 0; q < pts.length; q++) { const dx = pts[q][0] / k - i, dy = pts[q][1] / k - j, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; n = q; } else if (d < d2) d2 = d; }
      const e = (Math.sqrt(d2) - Math.sqrt(d1)) / 2, o = (j * w + i) * 4, a = clamp((e - band) / 1.2, 0, 1);
      const streak = 0.025 * Math.sin((Math.atan2(pts[n][1] / k - j, pts[n][0] / k - i)) * 9 + n);
      img.data[o] = 52 + (230 - 52) * a; img.data[o + 1] = 96 + (166 - 96 + streak * 255) * a; img.data[o + 2] = 196 + (180 - 196) * a; img.data[o + 3] = 255;
    }
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; tmp.getContext('2d').putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true; g.drawImage(tmp, 0, 0, W, H);
    if (zone3) { g.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y] of pts) if (rn() < 0.45) { g.beginPath(); g.arc(x + (rn() - 0.5) * cell * 0.3, y + (rn() - 0.5) * cell * 0.3, 1.8 + 2 * rn(), 0, 6.283); g.fill(); } }
  }
  $('#micro-k').innerHTML = s < 4
    ? `<i class="k-scar"></i>scar <i class="k-cv"></i>central vein <i class="k-pt"></i>portal area${zone3 ? ' <i class="k-fat"></i>fat' : ''}`
    : `<i class="k-scar"></i>scar band <i class="k-nod"></i>nodule${zone3 ? ' <i class="k-fat"></i>fat' : ''}`;
}

// ---------- stiffness gauge (log scale 2 to 75 kPa) ----------
const LO = Math.log(2), HI = Math.log(75), gx = (k) => ((Math.log(clamp(k, 2, 75)) - LO) / (HI - LO)) * 100;
function gauge() {
  const f = stageOf(state.v), t = tOf(state.v), [a, b] = lsmBand(state.cause, f);
  const hiB = f === 4 ? 40 : b; // typical value: inside the band, not the device maximum
  const val = Math.exp(Math.log(a) + (Math.log(hiB) - Math.log(a)) * (0.15 + 0.7 * t));
  const zones = LSM_ZONES.map((z) => `<i class="z ${z.tone}" style="left:${gx(Math.max(2, z.from))}%;width:${gx(z.to) - gx(Math.max(2, z.from))}%"></i>`).join('');
  const ticks = [3, 5, 8, 12, 15, 25, 50, 75].map((k) => `<span class="tk" style="left:${gx(k)}%">${k}</span>`).join('');
  return `<div class="lv-gauge" aria-label="Liver stiffness scale">
    <div class="g-bar">${zones}<i class="band" style="left:${gx(a)}%;width:${gx(b) - gx(a)}%"></i><i class="mk" style="left:${gx(val)}%"></i></div>
    <div class="g-ticks">${ticks}</div></div>
    <div class="g-cap">Liver stiffness (FibroScan, kPa). The white box is the usual range for ${esc(`F${f}`)} in ${esc(CAUSES[state.cause].short.toLowerCase())}: <b>${f <= 1 ? `below ${b}` : f === 4 ? `${a} or more` : `${a} to ${b}`} kPa</b>${f <= 1 ? ' (F0 and F1 cannot be told apart by stiffness)' : ''}. The line is an example, not a measurement; stages overlap a lot.</div>`;
}

// ---------- panel text ----------
function stageText() {
  const f = stageOf(state.v), t = tOf(state.v), S = STAGES[f], w = within(t);
  let sub = '';
  if (f === 1 && CAUSES[state.cause].pattern === 'zone3') sub = t < 0.5 ? 'NASH CRN F1a' : 'NASH CRN F1b';
  if (f === 4) sub = `Laennec ${t < 0.34 ? '4A' : t < 0.67 ? '4B' : '4C'}`;
  $('#stage-o').innerHTML = `<b>F${f}</b> ${esc(S.name)} <span class="w">${f === 0 ? '' : `· ${w} in the range`}</span>${sub && !PATIENT ? ` <span class="doc" title="Shown to clinicians only">${esc(sub)}</span>` : ''}`;
  const extra = f === 4 && t >= 0.67 ? ' At this end the pressure in the portal vein is often high: the spleen grows, and veins in the gullet (varices) can form.' : '';
  $('#status').innerHTML = `<p class="say">${esc(S.say)}${esc(extra)}</p><p class="gross"><b>The liver itself:</b> ${esc(S.gross)}</p>${gauge()}`;
  $$('.lv-ticks button').forEach((b) => b.classList.toggle('on', +b.dataset.f === f));
  $('#s-o').textContent = `F${f}${f ? ` ${w}` : ''}`;
  rangesTable();
}
function zoneList(list, hit) { return `<ul class="zl">${list.map((z, i) => `<li class="${i === hit ? 'hit' : ''}">${esc(z.label)}</li>`).join('')}</ul>`; }
function rangesTable() {
  const f = stageOf(state.v), t = tOf(state.v), H = HISTO[f];
  const crn = Array.isArray(H.crn) ? H.crn.map((c, i) => `<span class="${(t < 0.5 ? 0 : 1) === i ? 'hit' : ''}">${esc(c)}</span>`).join('<br>') + (H.crnAlt ? `<br><span class="alt">or ${esc(H.crnAlt)}</span>` : '') : esc(H.crn);
  const lae = H.laennec ? `<tr><th>Laennec (cirrhosis)</th><td>${H.laennec.map((c, i) => `<span class="${(t < 0.34 ? 0 : t < 0.67 ? 1 : 2) === i ? 'hit' : ''}">${esc(c)}</span>`).join('<br>')}</td></tr>` : '';
  const band = (c) => { const [a, b] = lsmBand(c, f); return f <= 1 ? `below ${b}` : f === 4 ? `${a} or more` : `${a} to ${b}`; };
  const all = [0, 1, 2, 3, 4].map((k) => `<tr class="${k === f ? 'hit' : ''}"><td>F${k}</td><td>${(() => { const [a, b] = lsmBand('masld', k); return k <= 1 ? `&lt; ${b}` : k === 4 ? `≥ ${a}` : `${a} to ${b}`; })()}</td><td>${(() => { const [a, b] = lsmBand('viral', k); return k <= 1 ? `&lt; ${b}` : k === 4 ? `≥ ${a}` : `${a} to ${b}`; })()}</td></tr>`).join('');
  $('#ranges').innerHTML = `
    <table class="lv-t"><tbody>
      <tr><th>METAVIR</th><td>${esc(H.metavir)}</td></tr>
      <tr><th>NASH CRN (Kleiner)</th><td>${crn}</td></tr>
      <tr><th>Ishak (approx.)</th><td>${esc(H.ishak)}${H.check ? ' <span class="q" title="Equivalence not yet checked by a doctor">?</span>' : ''}</td></tr>${lae}
      <tr><th>Liver stiffness</th><td>Fatty liver: <b>${band('masld')} kPa</b><br>Hepatitis C: <b>${band('viral')} kPa</b></td></tr>
      <tr><th>FIB-4 (usual zone)</th><td>${zoneList(FIB4, TYPICAL_ZONE[f])}</td></tr>
      <tr><th>ELF (usual zone)</th><td>${zoneList(ELF, TYPICAL_ZONE[f])}</td></tr>
      ${f >= 3 ? `<tr><th>Baveno VII</th><td>${BAVENO.map((b) => esc(b.label) + (b.check ? ' <span class="q" title="Not yet checked against the consensus text">?</span>' : '')).join('<br>')}</td></tr>` : ''}
    </tbody></table>
    <h4>Stiffness by stage (kPa, transient elastography)</h4>
    <table class="lv-t all"><thead><tr><th>Stage</th><th>Fatty liver</th><th>Hepatitis C</th></tr></thead><tbody>${all}</tbody></table>
    <p class="small">Fatty liver: ${esc(LSM.masld.src)}. Hepatitis C: ${esc(LSM.viral.src)}. Hepatitis B and alcohol use their own, mostly lower or higher, cut-offs. MASLD risk zones (below 8, 8 to 12, above 12 kPa; FIB-4 1.3 and 2.67; ELF 7.7 and 9.8): EASL-EASD-EASO 2024 and AASLD 2023. A stiffness reading can be falsely high after a meal, with hepatitis flares, heart failure or a blocked bile duct.</p>
    <details class="small"><summary>Sources</summary><ol>${SOURCES.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></details>
    <p class="review">For hepatologist review: cut-offs, the Ishak and Laennec equivalents ('?') and the drawings. Education only, not for staging a patient.</p>`;
}

// ---------- update ----------
function apply() {
  const s = state.v / 20;
  U.uS.value = s;
  U.uFat.value = CAUSES[state.cause].pattern === 'zone3' ? 0.28 * (1 - 0.4 * ss(4, 5, s)) : 0;
  U.uCell.value = CAUSES[state.cause].pattern === 'zone3' ? 0.7 : 1.15; // fatty liver / alcohol: smaller nodules (drawn larger than life)
  if (groups.spleen) { const k = 1 + 0.32 * ss(4.25, 5, s); groups.spleen.scale.setScalar(k); groups.spleen.visible = state.spleen; }
  for (const k of ['portal', 'hepvein', 'ivc']) if (groups[k]) groups[k].visible = state.inside;
  if (liverMat) { liverMat.opacity = state.inside ? 0.38 : 1; liverMat.depthWrite = !state.inside; liverMat.needsUpdate = false; }
  $('#s').value = state.v;
  $$('[data-cause]').forEach((b) => b.classList.toggle('on', b.dataset.cause === state.cause));
  $('#micro').hidden = !state.micro;
  stageText(); drawMicro();
}
function setV(v) { state.v = clamp(v, 0, 99.9); apply(); }

// ---------- UI ----------
$('#s').addEventListener('input', (e) => setV(+e.target.value));
$$('.lv-ticks button').forEach((b) => b.addEventListener('click', () => setV(+b.dataset.f * 20 + 10)));
$$('[data-cause]').forEach((b) => b.addEventListener('click', () => { state.cause = b.dataset.cause; apply(); }));
$$('.mv-views [data-view]').forEach((b) => b.addEventListener('click', () => { view.cur = b.dataset.view; view(b.dataset.view); }));
const tog = (id, k) => { const b = $(id); b.setAttribute('aria-pressed', String(state[k])); b.addEventListener('click', () => { state[k] = !state[k]; b.setAttribute('aria-pressed', String(state[k])); apply(); }); };
tog('#t-spleen', 'spleen'); tog('#t-inside', 'inside'); tog('#t-labels', 'labels'); tog('#t-micro', 'micro');
$$('.tabs [role=tab]').forEach((b) => b.addEventListener('click', () => {
  state.tab = b.dataset.tab;
  $$('.tabs [role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  $$('.tab[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== state.tab; });
}));
$('#fold').addEventListener('click', () => { const p = $('#panel'); const f = p.classList.toggle('folded'); $('#fold').setAttribute('aria-expanded', String(!f)); $('#fold').textContent = f ? '▴' : '▾'; });
let playT = null;
$('#play').addEventListener('click', () => {
  if (playT) { cancelAnimationFrame(playT); playT = null; $('#play').setAttribute('aria-pressed', 'false'); return; }
  $('#play').setAttribute('aria-pressed', 'true'); const t0 = performance.now(), v0 = state.v >= 99 ? 0 : state.v;
  const step = (now) => { const v = v0 + (now - t0) / 1000 * 9; setV(Math.min(99.9, v)); if (v < 99.9) playT = requestAnimationFrame(step); else { playT = null; $('#play').setAttribute('aria-pressed', 'false'); } };
  playT = requestAnimationFrame(step);
});
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200); }
function link(patient) {
  const u = new URL(location.href); u.search = ''; u.hash = '';
  u.searchParams.set('s', state.v.toFixed(0)); u.searchParams.set('cause', state.cause); if (patient) u.searchParams.set('patient', '1');
  return u.toString();
}
$('#share').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link(true)); toast('Patient link copied'); } catch { prompt('Copy this link', link(true)); } });
$('#snap').addEventListener('click', () => {
  render(); const a = document.createElement('a'); a.download = `liver-F${stageOf(state.v)}.png`;
  const c = document.createElement('canvas'), w = canvas.width, h = canvas.height; c.width = w; c.height = h + 60 * devicePixelRatio;
  const g = c.getContext('2d'); g.fillStyle = '#0b0f14'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0);
  if (state.micro) { const r = $('#micro-c').getBoundingClientRect(), k = w / innerWidth; g.drawImage($('#micro-c'), r.left * k, r.top * k, r.width * k, r.height * k); }
  g.fillStyle = '#e9eef4'; g.font = `${15 * devicePixelRatio}px sans-serif`;
  g.fillText(`Liver fibrosis F${stageOf(state.v)}: ${STAGES[stageOf(state.v)].name}. Educational illustration, not a diagnosis.`, 14 * devicePixelRatio, h + 24 * devicePixelRatio);
  g.fillStyle = '#9aa7b6'; g.font = `${11 * devicePixelRatio}px sans-serif`;
  g.fillText('Anatomy: BodyParts3D, © The Database Center for Life Science, CC BY 4.0 (modified). Changes with stage are illustrative.', 14 * devicePixelRatio, h + 46 * devicePixelRatio);
  a.href = c.toDataURL('image/png'); a.click();
});

// ---------- loop ----------
function render() { renderer.render(scene, camera); }
function frame(now) {
  if (anim) {
    const k = Math.min(1, (now - anim.t0) / 700), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(anim.from.p, anim.to.p, e); controls.target.lerpVectors(anim.from.t, anim.to.t, e); if (k >= 1) anim = null;
  }
  controls.update(); render(); placeLabels();
  requestAnimationFrame(frame);
}
addEventListener('resize', drawMicro);

load().then(() => {
  view.cur = 'front'; view('front', true); $$('.mv-views [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === 'front'));
  apply(); $('#loading').remove(); requestAnimationFrame(frame);
}).catch((e) => { console.error(e); $('#loading').textContent = 'Could not load the liver model.'; });

mountChat({
  extraContext: () => `Liver fibrosis page. Stage F${stageOf(state.v)} (${STAGES[stageOf(state.v)].name}), ${within(tOf(state.v))} in the range; cause shown: ${CAUSES[state.cause].label}.`,
  suggestions: () => ['How do I explain F2 fibrosis to a patient?', 'Can liver fibrosis reverse?', 'What does a FibroScan reading of 10 kPa mean?'],
});
