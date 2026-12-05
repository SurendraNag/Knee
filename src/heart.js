// Heart page (heart.html). Two conditions on one 3D heart (BodyParts3D, see scripts/build-heart.mjs):
//  - Blocked heart artery: one slider from a healthy coronary artery through early plaque, narrowing and severe
//    narrowing to a clot (heart attack). Pick the artery (LAD, circumflex, right coronary, left main) and where along
//    it; the heart muscle that artery feeds beyond that point turns dusky (short of blood) and, through the heart-attack
//    stage, pale (dead muscle, later scar). Blood-flow pulses run along the arteries and slow or stop past the
//    blockage. Treatments: medicines, a stent (drawn at the blockage) or a bypass graft (drawn from the aorta, or from
//    the chest-wall artery for the LAD, to beyond the blockage).
//  - Narrow aortic valve (aortic stenosis): the cusps thicken and calcify; a close-up from above shows the opening
//    shrink with each beat. Treatments: TAVI, surgical valve replacement.
// A close-up inset draws the inside of the artery (lengthwise and across) or the valve from above. The Organs tab
// explains, both ways, how other organs and conditions affect the heart. Frame: cm, centred on the ventricles,
// +X = the body's left, +Y up, +Z front. Areas fed by each artery are the nearest-artery areas worked out by the build
// script (a typical right-dominant heart), not a patient's.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { APP_VERSION } from './version.js';
import { lockPageZoom } from './touch.js';
import { mountChat } from './chat.js';
import { CAD, MI_TIME, ARTERIES, SITES, CAD_TREAT, AS, AS_TREAT, DETAILS, LINKS, SOURCES } from './heart-conditions.js';
import './style.css';
import './spine-move.css';
import './liver.css';
import './heart.css';
lockPageZoom();

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#version').textContent = `v${APP_VERSION}`;
const QS = new URLSearchParams(location.search);
const PATIENT = QS.get('patient') === '1';
document.documentElement.classList.toggle('patient', PATIENT);

// ---------- state ----------
const state = {
  cond: QS.get('c') === 'as' ? 'as' : 'cad',
  v: clamp(parseFloat(QS.get('s') ?? '0') || 0, 0, 99.9),
  art: ARTERIES[QS.get('a')] ? QS.get('a') : 'lad',
  site: SITES[QS.get('w')] ? QS.get('w') : 'prox',
  treat: QS.get('t') || 'none',
  inside: false, beat: true, flow: true, veins: false, labels: true, inset: true, tab: 'stage', organ: null,
};
if (state.cond === 'as' && !AS_TREAT[state.treat]) state.treat = 'none';
if (state.cond === 'cad' && !CAD_TREAT[state.treat]) state.treat = 'none';
if (!QS.has('s')) state.v = state.cond === 'cad' ? 50 : 70;
const stageOf = (v) => Math.min(4, Math.floor(v / 20));
const tOf = (v) => (v - stageOf(v) * 20) / 20;
const within = (t) => (t < 0.34 ? 'early' : t < 0.67 ? 'middle' : 'late');

// ---------- renderer / scene ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
const rig = new THREE.Group(); camera.add(rig); scene.add(camera);
const key = new THREE.DirectionalLight(0xfff1e0, 2.3); key.position.set(-12, 14, 10); rig.add(key);
const fill = new THREE.DirectionalLight(0xdbe8ff, 0.7); fill.position.set(14, 2, 8); rig.add(fill);
const rimL = new THREE.DirectionalLight(0xcfe0ff, 1.2); rimL.position.set(4, 10, -16); rig.add(rimL);
for (const l of [key, fill, rimL]) { l.target.position.set(0, 0, -60); rig.add(l.target); }
scene.add(new THREE.HemisphereLight(0x9fb4cc, 0x2a2018, 0.35));
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 6; controls.maxDistance = 90;
controls.screenSpacePanning = true; controls.zoomToCursor = true;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
const TARGET = new THREE.Vector3(0, 1.2, 0);
const VIEWS = { front: [-0.15, 0.1, 1], left: [1, 0.05, 0.25], back: [0.15, -0.55, -0.85], top: [0.05, 1, 0.35] };
let anim = null;
function view(name, instant) {
  view.cur = name;
  const tall = innerWidth < innerHeight, d = new THREE.Vector3(...VIEWS[name]).normalize(), dist = tall ? 46 : 34;
  const up = Math.abs(d.y) > 0.9 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const r = new THREE.Vector3().crossVectors(up, d).normalize(), u = new THREE.Vector3().crossVectors(d, r).normalize();
  const close = name === 'valve', t = close && view.valveT ? view.valveT.clone() : TARGET.clone();
  if (close) d.multiplyScalar(0.62);
  if (tall) t.addScaledVector(u, -5.5); else if (innerWidth > 1000) t.addScaledVector(r, -3.5);
  const to = { p: t.clone().add(d.multiplyScalar(dist)), t };
  $$('.mv-views [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
  if (instant) { camera.position.copy(to.p); controls.target.copy(to.t); return; }
  anim = { from: { p: camera.position.clone(), t: controls.target.clone() }, to, t0: performance.now() };
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w < h ? 40 : 30; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- materials ----------
// heart muscle: the area fed by the chosen artery beyond the blockage turns dusky (uIsch) then pale (uDead), or scar
const U = {
  uSel: { value: new THREE.Vector4() }, uFrom: { value: 0 }, uIsch: { value: 0 }, uDead: { value: 0 }, uScar: { value: 0 },
  uTime: { value: 0 }, uBlock: { value: 99 }, uFlowCut: { value: 0 }, uHL: { value: 0 },
};
const AREA = /* glsl */`
uniform vec4 uSel; uniform float uFrom;
float hvArea(float terr, float along) {
  float s = terr < 0.5 ? uSel.x : terr < 1.5 ? uSel.y : terr < 2.5 ? uSel.z : uSel.w;
  return s * smoothstep(uFrom - 0.5, uFrom + 0.6, along);
}
float hvHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float hvNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hvHash(i), hvHash(i + vec3(1,0,0)), f.x), mix(hvHash(i + vec3(0,1,0)), hvHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hvHash(i + vec3(0,0,1)), hvHash(i + vec3(1,0,1)), f.x), mix(hvHash(i + vec3(0,1,1)), hvHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
function muscleMaterial(color, area = true) {
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.48, clearcoat: 0.45, clearcoatRoughness: 0.35, transparent: true, opacity: 1, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => `muscle-${area}`; // the two variants differ only by a value, not in the function text
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float aTerr; attribute float aAlong; varying float vTerr; varying float vAlong; varying vec3 vObj;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vTerr = aTerr; vAlong = aAlong; vObj = position;');
    sh.fragmentShader = 'uniform float uIsch; uniform float uDead; uniform float uScar; varying float vTerr; varying float vAlong; varying vec3 vObj;\n' + AREA + sh.fragmentShader
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        float a = ${area ? 'hvArea(vTerr, vAlong)' : '0.0'};
        float n = hvNoise(vObj * 1.6), n2 = hvNoise(vObj * 4.0);
        vec3 c = diffuse * (0.92 + 0.16 * n2);
        vec3 dusky = vec3(0.20, 0.07, 0.16), dead = mix(vec3(0.46, 0.31, 0.22), vec3(0.32, 0.10, 0.09), 0.55 * n), scar = vec3(0.66, 0.56, 0.52);
        c = mix(c, dusky, a * uIsch * 0.85);
        float d = a * smoothstep(0.0, 0.55, uDead - 0.35 * n * (1.0 - uDead));
        c = mix(c, dead, d);
        c = mix(c, scar, a * uScar * (0.75 + 0.25 * n2));
        vec4 diffuseColor = vec4(c, opacity);`);
  };
  return mat;
}
// coronary arteries: blood-flow pulses travel along them; past the blockage they slow and fade
function arteryMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xc8322a, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, emissive: 0x000000 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float aTerr; attribute float aAlong; varying float vTerr; varying float vAlong;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vTerr = aTerr; vAlong = aAlong;');
    sh.fragmentShader = 'uniform float uTime; uniform float uFlowCut; uniform float uHL; varying float vTerr; varying float vAlong;\n' + AREA + sh.fragmentShader
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
        float a = hvArea(vTerr, vAlong);
        float flow = 1.0 - a * uFlowCut;
        float wave = 0.5 + 0.5 * sin(vAlong * 2.2 - uTime * 7.0 * mix(0.15, 1.0, flow));
        vec3 c = diffuse * mix(0.55, 1.0, flow) * (0.82 + 0.3 * wave * flow);
        c = mix(c, vec3(0.28, 0.12, 0.2), a * uFlowCut * 0.7);
        vec4 diffuseColor = vec4(c, opacity);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.5, 0.06, 0.04) * wave * flow * 0.35 + vec3(0.45, 0.35, 0.05) * uHL;`);
  };
  return mat;
}
const plain = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, clearcoat: 0.35, ...o });
const valveMat = plain(0xe8d6bf, { roughness: 0.6, side: THREE.DoubleSide });
const aorticMat = plain(0xe8d6bf, { roughness: 0.6, side: THREE.DoubleSide });
const MATS = {
  ventricles: muscleMaterial(0x8e2a22), atria: muscleMaterial(0x9a3a30, false), papillary: muscleMaterial(0x7d241d),
  aorticValve: aorticMat, pulmValve: valveMat, mitral: valveMat, tricuspid: valveMat,
  cveins: plain(0x3b4f9a), aorta: plain(0xc0392b, { clearcoat: 0.6 }), pulmArt: plain(0x4a5fb0, { clearcoat: 0.6 }),
  pulmVein: plain(0xb8423a), cavae: plain(0x3b4f9a),
};
const ART = arteryMaterial();
const WALLS = ['ventricles', 'atria'];

// ---------- load ----------
const groups = {}; let man, heartBox = new THREE.Box3();
const heart = new THREE.Group(); scene.add(heart);
const centres = {};
async function load() {
  const base = import.meta.env.BASE_URL;
  const [m, raw] = await Promise.all([fetch(`${base}heart/manifest.json`).then((r) => r.json()), fetch(`${base}heart/heart.dat`).then((r) => r.arrayBuffer())]);
  man = m;
  let bin = raw; const u8 = new Uint8Array(raw, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) bin = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  for (const e of man.meshes) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bin.slice(e.pos, e.pos + e.nv * 12)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bin.slice(e.nrm, e.nrm + e.nv * 3)), 3, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(bin.slice(e.idx, e.idx + e.nt * 12)), 1));
    if (e.terr !== undefined) {
      g.setAttribute('aTerr', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(bin.slice(e.terr, e.terr + e.nv))), 1));
      g.setAttribute('aAlong', new THREE.BufferAttribute(new Float32Array(bin.slice(e.along, e.along + e.nv * 4)), 1));
    }
    g.computeBoundingSphere(); g.computeBoundingBox();
    const grp = ['lm', 'lad', 'lcx', 'rca'].includes(e.group) ? 'cor' : e.group;
    const mesh = new THREE.Mesh(g, grp === 'cor' ? ART : MATS[grp]);
    mesh.name = e.name; mesh.userData.group = e.group;
    if (!groups[grp]) { groups[grp] = new THREE.Group(); groups[grp].name = grp; heart.add(groups[grp]); }
    groups[grp].add(mesh);
    if (e.group === 'ventricles') heartBox.union(g.boundingBox);
    const k = e.group; if (!centres[k]) centres[k] = new THREE.Box3(); centres[k].union(g.boundingBox);
  }
  for (const k of Object.keys(centres)) centres[k] = centres[k].getCenter(new THREE.Vector3());
  for (const c of groups.cor.children) c.renderOrder = 2;
  // label points: the ventricles' left and right halves, the atria, the great vessels' tops
  const vb = heartBox;
  centres.LV = new THREE.Vector3(lerp(vb.min.x, vb.max.x, 0.78), lerp(vb.min.y, vb.max.y, 0.3), lerp(vb.min.z, vb.max.z, 0.55));
  centres.RV = new THREE.Vector3(lerp(vb.min.x, vb.max.x, 0.3), lerp(vb.min.y, vb.max.y, 0.38), vb.max.z - 1.2);
  const top = (grp, name) => { const mm = groups[grp].children.find((c) => c.name === name); if (!mm) return null; const b = mm.geometry.boundingBox; return new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y - 1, (b.min.z + b.max.z) / 2); };
  centres.aortaTop = top('aorta', 'Arch of aorta'); centres.pulmTop = top('pulmArt', 'Pulmonary trunk');
  const atr = (name) => { const mm = groups.atria.children.find((c) => c.name === name); return mm.geometry.boundingBox.getCenter(new THREE.Vector3()); };
  centres.LA = atr('Wall of left atrium'); centres.RA = atr('Wall of right atrium');
  centres.RA.x -= 1.5; centres.RA.z += 1;
  // the aortic valve: centre, size and the direction up the aorta (for the close-up view and the TAVI frame)
  const vb2 = new THREE.Box3(); for (const c of groups.aorticValve.children) vb2.union(c.geometry.boundingBox);
  centres.av = vb2.getCenter(new THREE.Vector3()); centres.avSize = vb2.getSize(new THREE.Vector3());
  centres.avAxis = groups.aorta.children.find((m) => m.name === 'Ascending aorta').geometry.boundingBox.getCenter(new THREE.Vector3()).sub(centres.av).normalize();
  VIEWS.valve = centres.avAxis.clone().add(new THREE.Vector3(0, 0, 0.35)).normalize().toArray(); view.valveT = centres.av.clone();
  heart.updateMatrixWorld(true);
}

// ---------- the artery's main course (centreline from the build) ----------
function course(art) { return man.centre[art]; }
function rangeOf(art) { const c = course(art); return [c[0][3], c[c.length - 1][3]]; }
function siteAlong(art, site) {
  const [a, b] = rangeOf(art);
  if (art === 'lm') return lerp(a, b, 0.5);
  const f = { prox: 0.14, mid: 0.42, dist: 0.7 }[site];
  return lerp(a, b, f);
}
function pointAt(art, along) {
  const c = course(art); let i = 0;
  while (i < c.length - 2 && c[i + 1][3] < along) i++;
  const p = c[i], q = c[i + 1], t = clamp((along - p[3]) / Math.max(1e-6, q[3] - p[3]), 0, 1);
  return new THREE.Vector3(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t));
}
// the artery's radius near a point: mean distance of nearby artery vertices to the centreline point
function radiusAt(p) {
  let s = 0, n = 0;
  for (const m of groups.cor.children) {
    const pos = m.geometry.attributes.position.array;
    if (m.geometry.boundingSphere.center.distanceTo(p) > m.geometry.boundingSphere.radius + 1) continue;
    for (let i = 0; i < pos.length; i += 3) { const d = Math.hypot(pos[i] - p.x, pos[i + 1] - p.y, pos[i + 2] - p.z); if (d < 0.45) { s += d; n++; } }
  }
  return n ? clamp(s / n, 0.08, 0.2) : 0.15;
}

// ---------- blockage marker, stent, bypass graft ----------
const extras = new THREE.Group(); heart.add(extras);
const plaqueMat = plain(0xe8c25a, { roughness: 0.6, clearcoat: 0.2 });
const clotMat = plain(0x6e0f14, { roughness: 0.55, clearcoat: 0.5 });
const stentMat = new THREE.MeshStandardMaterial({ color: 0xd9dee6, metalness: 0.9, roughness: 0.25, wireframe: true });
const stentCore = new THREE.MeshPhysicalMaterial({ color: 0xc8322a, roughness: 0.35, clearcoat: 0.6 });
const graftMat = plain(0xb0475a, { clearcoat: 0.5 });
const tavMat = new THREE.MeshStandardMaterial({ color: 0xd9dee6, metalness: 0.9, roughness: 0.25, wireframe: true });
let plaque, clot, stent, graft, tav, blockP = new THREE.Vector3();
function curveAlong(art, a0, a1) {
  const pts = []; for (let k = 0; k <= 8; k++) pts.push(pointAt(art, lerp(a0, a1, k / 8)));
  return new THREE.CatmullRomCurve3(pts);
}
function buildExtras() {
  for (const o of [...extras.children]) { o.traverse((m) => m.geometry?.dispose()); extras.remove(o); }
  plaque = clot = stent = graft = tav = null;
  if (state.cond === 'cad') {
    const art = state.art, along = siteAlong(art, state.site), p = pointAt(art, along), r = radiusAt(p);
    blockP.copy(p);
    const dir = pointAt(art, along + 0.3).sub(pointAt(art, along - 0.3)).normalize();
    plaque = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), plaqueMat);
    plaque.position.copy(p); plaque.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); plaque.userData.r = r;
    extras.add(plaque);
    clot = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), clotMat);
    clot.position.copy(p).addScaledVector(dir, 0.25); clot.quaternion.copy(plaque.quaternion); clot.userData.r = r;
    extras.add(clot);
    const [a, b] = rangeOf(art), half = art === 'lm' ? 0.45 : 0.75;
    const sc = curveAlong(art, clamp(along - half, a, b), clamp(along + half, a, b));
    stent = new THREE.Group();
    stent.add(new THREE.Mesh(new THREE.TubeGeometry(sc, 24, r * 1.32, 12, false), stentMat));
    stent.add(new THREE.Mesh(new THREE.TubeGeometry(sc, 24, r * 1.12, 12, false), stentCore));
    extras.add(stent);
    // bypass: the LAD gets the chest-wall artery (internal mammary, LIMA) coming down from above; the others a leg-vein
    // graft from the aorta. A left main blockage gets both: LIMA to the LAD and a vein graft to the circumflex.
    const jobs = art === 'lm' ? [['lad', 0.3], ['lcx', 0.3]] : [[art, null]];
    graft = new THREE.Group(); extras.add(graft);
    for (const [ga, f] of jobs) {
      const [ga0, ga1] = rangeOf(ga), gAlong = f === null ? clamp(along + (ga === 'rca' ? 2.6 : 1.6), ga0, ga1) : lerp(ga0, ga1, f);
      const target = pointAt(ga, gAlong), out = target.clone().normalize(), lima = ga === 'lad';
      let from, mid;
      if (lima) { from = new THREE.Vector3(3.2, 8.5, 4.2); mid = target.clone().lerp(from, 0.5).addScaledVector(out, 2.2); }
      else { from = aortaFront(); from.addScaledVector(from.clone().setY(0).normalize(), 0.15); mid = from.clone().lerp(target, 0.5); mid.addScaledVector(mid.clone().normalize().add(new THREE.Vector3(0, 0, ga === 'rca' ? 1.2 : 0)).normalize(), 2.6); }
      const gc = new THREE.CatmullRomCurve3([from, from.clone().lerp(mid, 0.6), mid, mid.clone().lerp(target, 0.6).addScaledVector(out, 0.4), target], false, 'centripetal');
      graft.add(new THREE.Mesh(new THREE.TubeGeometry(gc, 60, lima ? 0.17 : 0.24, 12, false), graftMat));
      if (!graft.userData.at) { graft.userData.at = gc.getPoint(0.45); graft.userData.label = art === 'lm' ? 'Grafts: chest-wall artery and leg vein' : lima ? 'Graft: chest-wall artery (LIMA)' : 'Graft: leg vein'; }
    }
  } else {
    // TAVI: a metal frame inside the aortic root, around the old cusps
    const c = centres.av, s = centres.avSize, axis = centres.avAxis;
    const R = Math.max(s.x, s.z) * 0.42;
    tav = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.08, R * 0.95, 2.4, 18, 4, true), tavMat);
    tav.position.copy(c).addScaledVector(axis, 0.3); tav.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    extras.add(tav);
  }
}
function aortaFront() {
  const m = groups.aorta.children.find((x) => x.name === 'Ascending aorta'), p = m.geometry.attributes.position.array;
  const bb = m.geometry.boundingBox, y = lerp(bb.min.y, bb.max.y, 0.85); let best = null, bz = -1e9;
  for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - y) < 0.4 && p[i + 2] > bz) { bz = p[i + 2]; best = new THREE.Vector3(p[i], p[i + 1], p[i + 2] - 0.1); }
  return best;
}

// ---------- labels ----------
function labelList() {
  const L = [];
  if (state.cond === 'cad') {
    const sel = state.art;
    for (const k of ['lad', 'lcx', 'rca']) {
      const c = course(k), p = pointAt(k, lerp(c[0][3], c[c.length - 1][3], k === 'rca' ? 0.25 : k === 'lad' ? 0.35 : 0.4));
      L.push({ p, text: ARTERIES[k].label, cls: k === sel || (sel === 'lm' && k !== 'rca') ? 'lb sel' : 'lb' });
    }
    if (sel === 'lm') L.push({ p: pointAt('lm', siteAlong('lm')), text: 'Left main', cls: 'lb sel' });
    const s = stageOf(state.v), tr = state.treat;
    const stented = tr === 'stent' && s >= 2, bypassed = tr === 'bypass' && s >= 2, opened = stented || bypassed;
    if (s >= 1 && !stented) L.push({ p: blockP.clone().add(new THREE.Vector3(0, 0.9, 0.5)), text: s === 4 ? 'Clot' : s === 1 ? 'Early plaque' : 'Plaque', cls: 'lb hit' });
    if (stented) L.push({ p: blockP.clone().add(new THREE.Vector3(0, 0.9, 0.5)), text: 'Stent', cls: 'lb hit' });
    if (bypassed && graft) L.push({ p: graft.userData.at, text: graft.userData.label, cls: 'lb hit' });
    const tt = tOf(state.v);
    if (s === 3 && !opened) L.push({ p: infarctCentre(), text: 'Short of blood with effort', cls: 'lb nerve' });
    if (s === 4 && !(opened && tt < 0.25)) L.push({ p: infarctCentre(), text: tt > 0.85 || opened ? 'Damaged muscle' : 'Muscle dying', cls: 'lb nerve' });
  } else {
    if (centres.av) L.push({ p: centres.av, text: state.treat === 'tavi' ? 'New valve (TAVI)' : 'Aortic valve', cls: 'lb hit' });
  }
  L.push({ p: centres.aortaTop, text: 'Aorta' }, { p: centres.pulmTop, text: 'Pulmonary artery' });
  const busy = innerWidth < 760 || state.cond === 'as' || stageOf(state.v) >= 3;
  if (!busy && (state.cond === 'as' || !state.inside)) L.push({ p: centres.LV, text: 'Left ventricle' }, { p: centres.RV, text: 'Right ventricle' }, { p: centres.RA, text: 'Right atrium' }, { p: centres.LA, text: 'Left atrium' });
  return L;
}
let infC = null, infKey = '';
function infarctCentre() {
  const k = `${state.art}:${state.site}`; if (infKey === k && infC) return infC;
  const sel = selMask(), from = siteAlong(state.art, state.site), c = new THREE.Vector3(); let n = 0;
  for (const m of groups.ventricles.children) {
    const p = m.geometry.attributes.position.array, t = m.geometry.attributes.aTerr.array, al = m.geometry.attributes.aAlong.array, nr = m.geometry.attributes.normal;
    for (let i = 0; i < t.length; i++) if (sel[t[i]] && al[i] > from && (nr.getX(i) * p[i * 3] + nr.getY(i) * p[i * 3 + 1] + nr.getZ(i) * p[i * 3 + 2]) > 0) { c.x += p[i * 3]; c.y += p[i * 3 + 1]; c.z += p[i * 3 + 2]; n++; }
  }
  if (n) c.multiplyScalar(1 / n);
  // push out to the surface along the direction from the heart's centre
  const dir = c.clone().normalize(); c.addScaledVector(dir, 0.8);
  infKey = k; return (infC = c);
}
function placeLabels() {
  const box = $('#labels');
  if (!state.labels || !man) { box.innerHTML = ''; return; }
  const w = innerWidth, h = innerHeight, v = new THREE.Vector3(); let html = '';
  for (const l of labelList()) {
    if (!l.p) continue;
    v.copy(l.p).applyMatrix4(heart.matrixWorld).project(camera); if (v.z > 1) continue;
    const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
    html += `<span class="${l.cls || 'lb'}" style="transform:translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-50%)">${esc(l.text)}</span>`;
  }
  box.innerHTML = html;
}

// ---------- the close-up inset ----------
const ic = $('#inset-c'), ig = ic.getContext('2d');
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function narrowNow() {
  const s = stageOf(state.v), t = tOf(state.v), [a, b] = CAD[s].narrow;
  if (s === 1) return lerp(0, 0.25, t);
  if (s === 4) return 1;
  return lerp(a, b, t) / 100;
}
function sizeInset() {
  const dpr = Math.min(devicePixelRatio, 2), W = ic.clientWidth, H = ic.clientHeight;
  if (!W) return null;
  if (ic.width !== Math.round(W * dpr)) { ic.width = Math.round(W * dpr); ic.height = Math.round(H * dpr); }
  ig.setTransform(dpr, 0, 0, dpr, 0, 0); return [W, H];
}
const cells = (() => { const r = rng(3); return Array.from({ length: 70 }, () => [r(), r(), 0.6 + 0.4 * r()]); })();
function drawArtery(now) {
  const sz = sizeInset(); if (!sz) return; const [W, H] = sz, g = ig;
  g.fillStyle = '#2a1416'; g.fillRect(0, 0, W, H);
  const s = stageOf(state.v), t = tOf(state.v), tr = state.treat;
  const n = narrowNow(), early = s === 1;
  const L = W * 0.66, cy = H * 0.5, R0 = H * 0.28, wall = H * 0.075, x0 = 8, x1 = L - 6, xm = (x0 + x1) / 2, span = (x1 - x0) * 0.22;
  const bump = (x) => Math.exp(-Math.pow((x - xm) / span, 2));
  // plaque height inward (narrowing) and outward (early remodelling)
  const stented = tr === 'stent' && s >= 2, bypassed = tr === 'bypass' && s >= 2;
  const nIn = stented ? 0.12 : n, out = (early ? 0.35 * t : 0.25) * (s >= 1 ? 1 : 0);
  const lumenTop = (x) => cy - R0 + 0; // the upper wall stays clear
  const lumenBot = (x) => cy + R0 - 2 * R0 * nIn * bump(x);
  // outer wall
  g.fillStyle = '#d98a8a';
  g.beginPath(); g.moveTo(x0, cy - R0 - wall);
  for (let x = x0; x <= x1; x += 2) g.lineTo(x, cy - R0 - wall);
  for (let x = x1; x >= x0; x -= 2) g.lineTo(x, cy + R0 + wall + wall * 2.2 * out * bump(x) + (s >= 2 ? wall * 0.8 * bump(x) : 0));
  g.closePath(); g.fill();
  // lumen (blood)
  g.fillStyle = '#8f1d22';
  g.beginPath(); g.moveTo(x0, lumenTop(x0));
  for (let x = x0; x <= x1; x += 2) g.lineTo(x, lumenTop(x));
  for (let x = x1; x >= x0; x -= 2) g.lineTo(x, Math.max(lumenTop(x) + 1, lumenBot(x)));
  g.closePath(); g.fill();
  // plaque: yellow fatty core under a whitish cap, in the lower wall
  if (s >= 1) {
    g.fillStyle = '#e8c25a';
    g.beginPath();
    for (let x = x0; x <= x1; x += 2) { const b = bump(x); g.lineTo(x, lerp(cy + R0 + wall * 0.4, lumenBot(x) + 3, Math.min(1, b * 1.4)) ); }
    for (let x = x1; x >= x0; x -= 2) g.lineTo(x, cy + R0 + wall * 0.4 + wall * 2.2 * out * bump(x));
    g.closePath(); g.fill();
    if (s >= 2) { // fibrous cap
      g.strokeStyle = '#f3e6d8'; g.lineWidth = 3; g.beginPath();
      for (let x = xm - span * 1.6; x <= xm + span * 1.6; x += 2) g.lineTo(x, lumenBot(x) + 1.5);
      g.stroke();
      if (s >= 3) { const r = rng(9); g.fillStyle = '#ffffff'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(xm + (r() - 0.5) * span * 2, cy + R0 + wall * (0.2 + r() * 0.6), 1.5 + r() * 2, 0, 6.283); g.fill(); } }
    }
  }
  // clot on the torn cap
  if (s === 4 && !stented) {
    const cl = tr === 'bypass' ? 1 : 1;
    g.fillStyle = '#4d0a0e'; g.beginPath();
    g.ellipse(xm + span * 0.2, cy - R0 * 0.05, span * 1.0 * cl, R0 * 1.0, 0, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(xm - span * 0.6 + k * span * 0.3, cy - R0 * 0.8); g.lineTo(xm - span * 0.4 + k * span * 0.25, cy + R0 * 0.6); g.stroke(); }
  }
  // stent struts
  if (stented) {
    g.strokeStyle = '#dfe5ee'; g.lineWidth = 1.6;
    for (const yy of [lumenTop(0) + 2, cy + R0 - 2 * R0 * 0.12 - 2]) { g.beginPath(); for (let x = xm - span * 1.7, k = 0; x <= xm + span * 1.7; x += 6, k++) g.lineTo(x, yy + (k % 2 ? 3 : -3)); g.stroke(); }
  }
  // bypass graft arching over
  if (bypassed) {
    g.strokeStyle = '#b0475a'; g.lineWidth = R0 * 0.7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0 + 6, cy - R0 - wall); g.bezierCurveTo(x0 + 10, 4, x1 - 30, 4, x1 - 24, cy - R0 - wall + 2); g.stroke();
    g.lineCap = 'butt';
  }
  // red cells flowing; past the blockage slower and fewer
  const flowPast = stented ? 1 : s === 4 ? 0 : 1 - Math.pow(n, 3); // with a bypass the blood goes round, through the graft
  for (const [u, v, k] of cells) {
    const speed = state.flow ? 0.12 : 0;
    let x = x0 + ((u + (now / 1000) * speed * k) % 1) * (x1 - x0);
    const before = x < xm - span * 0.6;
    if (!before && Math.abs(x - xm) < span * 0.6 && n > 0.9 && !stented) continue;
    if (!before && v > flowPast) continue;
    const top = lumenTop(x), bot = lumenBot(x); if (bot - top < 4) continue;
    const y = lerp(top + 3, bot - 3, v);
    g.fillStyle = '#e0414a'; g.beginPath(); g.ellipse(x, y, 3.2, 2.2, 0, 0, 6.283); g.fill();
  }
  // cross-section
  const cx = L + (W - L) / 2, cr = Math.min((W - L) / 2 - 6, H * 0.36);
  g.fillStyle = '#d98a8a'; g.beginPath(); g.arc(cx, cy, cr + (s >= 1 ? cr * 0.18 * (out + (s >= 2 ? 0.3 : 0)) : 0), 0, 6.283); g.fill();
  if (s >= 1) { g.fillStyle = '#e8c25a'; g.beginPath(); g.arc(cx, cy + cr * 0.12 * (s >= 2 ? 1 : out * 2), cr * (0.78 + 0.1 * out), 0, 6.283); g.fill(); }
  const nd = stented ? 0.12 : n, lr = cr * 0.72 * (1 - nd), ly = cy - cr * 0.72 * nd * 0.9; // narrowing by width (diameter), as in the lengthwise view
  g.fillStyle = '#8f1d22'; g.beginPath(); g.arc(cx, ly, Math.max(0, lr), 0, 6.283); g.fill();
  if (s === 4 && !stented) { g.fillStyle = '#4d0a0e'; g.beginPath(); g.arc(cx, cy - cr * 0.15, cr * 0.55, 0, 6.283); g.fill(); }
  if (stented) { g.strokeStyle = '#dfe5ee'; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.beginPath(); g.arc(cx, ly, lr, 0, 6.283); g.stroke(); g.setLineDash([]); }
  // % narrowing
  const pct = stented ? 0 : Math.round(n * 100);
  g.fillStyle = '#fff'; g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(s === 4 && !stented ? (bypassed ? 'bypassed' : 'blocked') : s <= 1 ? 'open' : `${pct}% narrowed`, cx, H - 6);
  g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = '11px system-ui, sans-serif';
  g.fillText('blood flow →', x0 + 2, H - 6);
  $('#inset-k').innerHTML = `<i class="k-wall"></i>artery wall <i class="k-fat2"></i>plaque <i class="k-blood"></i>blood${s === 4 && !stented ? ' <i class="k-clot"></i>clot' : ''}${stented ? ' <i class="k-metal"></i>stent' : ''}${bypassed ? ' <i class="k-graft"></i>graft' : ''}`;
}
function beatPhase(now) { // 0..1 squeeze (systole) at about 70 beats a minute
  const p = ((now / 1000) * 70 / 60) % 1; return p < 0.38 ? Math.sin((p / 0.38) * Math.PI) : 0;
}
function drawValve(now) {
  const sz = sizeInset(); if (!sz) return; const [W, H] = sz, g = ig;
  g.fillStyle = '#1b1012'; g.fillRect(0, 0, W, H);
  const s = stageOf(state.v), t = tOf(state.v), A = AS[s], tr = state.treat;
  const area = tr !== 'none' ? 2.2 : lerp(A.area[1], A.area[0], t); // cm²
  const cx = W / 2, cy = H / 2 - 4, R = Math.min(W, H) * 0.38;
  const open = state.beat ? beatPhase(now) : 1;
  // aortic wall ring
  g.fillStyle = '#c0392b'; g.beginPath(); g.arc(cx, cy, R + 8, 0, 6.283); g.fill();
  g.fillStyle = '#3a0d10'; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill();
  if (tr === 'tavi' || tr === 'savr') {
    g.strokeStyle = tr === 'tavi' ? '#dfe5ee' : '#f5f0e6'; g.lineWidth = tr === 'tavi' ? 2 : 6;
    g.beginPath(); if (tr === 'tavi') { for (let k = 0; k <= 36; k++) { const a = (k / 36) * 6.283, rr = R - 3 + (k % 2 ? 3 : -3); g.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); } } else g.arc(cx, cy, R - 3, 0, 6.283); g.stroke();
  }
  // opening: a three-pointed star whose size follows the opening area (healthy about 3.5 cm² fills the ring)
  const k = Math.sqrt(area / 3.6), o = open * k;
  const col = tr !== 'none' ? '#efe3d2' : `rgb(${lerp(232, 246, ss(0, 4, s + t))},${lerp(214, 240, ss(0, 4, s + t))},${lerp(191, 228, ss(0, 4, s + t))})`;
  for (let c = 0; c < 3; c++) {
    const a0 = (c / 3) * 6.283 - Math.PI / 2, a1 = a0 + 6.283 / 3, am = (a0 + a1) / 2;
    g.fillStyle = col; g.beginPath();
    // each cusp is a sector whose free edge runs from the wall to the opening's corners; open, the corners move out
    const d = Math.min(R * 0.97, R * 1.25 * o);
    const k0 = [cx + d * Math.cos(a0), cy + d * Math.sin(a0)], k1 = [cx + d * Math.cos(a1), cy + d * Math.sin(a1)]; // opening corners point at the commissures
    g.moveTo(cx + R * Math.cos(a0), cy + R * Math.sin(a0));
    g.arc(cx, cy, R, a0, a1);
    g.lineTo(k1[0], k1[1]);
    g.quadraticCurveTo(cx + d * 0.2 * Math.cos(am), cy + d * 0.2 * Math.sin(am), k0[0], k0[1]);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(80,40,30,0.5)'; g.lineWidth = 1; g.stroke();
    // calcium lumps
    if (tr === 'none' && s >= 1) { const r = rng(c * 13 + 5), nC = Math.round(2 + 9 * ss(1, 4.6, s + t)); g.fillStyle = '#ffffff';
      for (let q = 0; q < nC; q++) { const aa = lerp(a0 + 0.25, a1 - 0.25, r()), rr = R * lerp(0.55, 0.92, r()); g.beginPath(); g.arc(cx + rr * Math.cos(aa), cy + rr * Math.sin(aa), 1.5 + 3.2 * ss(1, 4.6, s + t) * r(), 0, 6.283); g.fill(); } }
  }
  g.fillStyle = '#fff'; g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(`opening about ${area.toFixed(1)} cm²${tr !== 'none' ? ' (new valve)' : ''}`, cx, H - 6);
  $('#inset-k').innerHTML = `<i class="k-cusp"></i>cusp <i class="k-blood"></i>opening${s >= 1 && tr === 'none' ? ' <i class="k-ca"></i>calcium' : ''}${tr === 'tavi' ? ' <i class="k-metal"></i>frame' : ''}`;
}

// ---------- panel ----------
function selMask() { return state.art === 'lm' ? [1, 1, 0, 1] : [state.art === 'lad' ? 1 : 0, state.art === 'lcx' ? 1 : 0, state.art === 'rca' ? 1 : 0, 0]; }
function stageText() {
  const s = stageOf(state.v), t = tOf(state.v), w = within(t);
  if (state.cond === 'cad') {
    const S = CAD[s], A = ARTERIES[state.art];
    $('#stage-o').innerHTML = `<b>${s + 1}</b> ${esc(S.name)} <span class="w">${s === 0 ? '' : `· ${w}`}</span>`;
    let extra = '';
    if (s === 4) { const T = MI_TIME.find((m) => t < m.upTo); extra = `<p class="mi"><b>${esc(T.when)}:</b> ${esc(T.what)}</p>`; }
    const area = s >= 2 ? `<p class="gross"><b>${esc(A.long)}</b> feeds ${esc(A.feeds)}</p>` : '';
    $('#status').innerHTML = `<p class="say">${esc(S.say)}</p>${extra}<p class="gross"><b>How it feels:</b> ${esc(S.feel)}</p>${area}`;
    $('#s-o').textContent = `${s + 1} of 5${s ? ` ${w}` : ''}`;
  } else {
    const S = AS[s], area = lerp(S.area[1], S.area[0], t), vmax = lerp(S.vmax[0], S.vmax[1], t), grad = lerp(S.grad[0], S.grad[1], t);
    $('#stage-o').innerHTML = `<b>${s + 1}</b> ${esc(S.name)} <span class="w">${s === 0 ? '' : `· ${w}`}</span> <span class="doc doc-only" title="Shown to clinicians only">${esc(S.stage)}</span>`;
    $('#status').innerHTML = `<p class="say">${esc(S.say)}</p>
      <table class="lv-t hv-num"><tbody>
        <tr><th>Valve opening</th><td><b>${area.toFixed(1)} cm²</b> <span class="alt">(healthy 3 to 4)</span></td></tr>
        <tr class="doc-only"><th>Peak speed through it</th><td>${vmax.toFixed(1)} m/s <span class="alt">(severe: 4 or more)</span></td></tr>
        <tr class="doc-only"><th>Mean pressure drop</th><td>${Math.round(grad)} mmHg <span class="alt">(severe: 40 or more)</span></td></tr>
      </tbody></table><p class="small">Example numbers for this point on the scale, by heart ultrasound (echo); 2020 ACC/AHA grading.</p>`;
    $('#s-o').textContent = `${s + 1} of 5${s ? ` ${w}` : ''}`;
  }
  $$('#ticks button').forEach((b) => b.classList.toggle('on', +b.dataset.k === s));
  treatText();
}
function treatText() {
  const T = state.cond === 'cad' ? CAD_TREAT : AS_TREAT, s = stageOf(state.v), t = tOf(state.v);
  $('#treats').innerHTML = Object.entries(T).map(([k, v]) => `<button data-treat="${k}" class="${k === state.treat ? 'on' : ''}">${esc(v.label)}</button>`).join('');
  $$('#treats [data-treat]').forEach((b) => b.addEventListener('click', () => { state.treat = b.dataset.treat; apply(true); }));
  let note = '';
  if (state.cond === 'cad') {
    if ((state.treat === 'stent' || state.treat === 'bypass') && s < 2) note = 'Plaque that is not narrowing the artery is not stented or bypassed: medicines and lifestyle treat it.';
    else if (state.treat === 'bypass' && s === 4) note = 'In a heart attack the artery is usually opened at once with a stent; bypass surgery is kept for when a stent is not possible or several arteries need it. The graft carries blood round the clot. ' + (t < 0.25 ? 'In time, the starved muscle recovers.' : t < 0.85 ? 'The muscle not yet dead is saved; the part already dead will scar.' : 'The dead muscle has already turned to scar.');
    else if (state.treat === 'stent' && s === 4) note = t < 0.25 ? 'Opened in time: the starved muscle recovers.' : t < 0.85 ? 'Opened now: the muscle that has not yet died is saved; the part already dead will scar.' : 'Opened late: the dead muscle has already turned to scar; treatment protects the rest of the heart.';
    else if (state.treat === 'meds' && s === 4) note = 'In a heart attack, medicines (blood thinners) are given straight away, but the artery also needs opening, usually with a stent.';
  } else if (state.treat !== 'none' && s < 4) note = 'Valve replacement is for severe narrowing; milder narrowing is watched with regular echo scans.';
  const say = T[state.treat]?.say || (state.cond === 'cad' ? 'Pick a treatment to see what it does.' : 'Pick a treatment to see what it does.');
  $('#treat-o').innerHTML = `<p class="say">${esc(say)}</p>${note ? `<p class="hit">${esc(note)}</p>` : ''}`;
}
function aboutText() {
  const D = DETAILS[state.cond];
  $('#about').innerHTML = `<h3 class="hv-h">${esc(D.title)}</h3>${D.sections.map(([h, p]) => `<details ${h === 'Warning signs' ? 'open' : ''}><summary>${esc(h)}</summary><p>${esc(p)}</p></details>`).join('')}
    <details class="small"><summary>Sources</summary><ol>${SOURCES.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></details>
    <p class="review doc-only">For cardiologist review: the stages, timings, artery areas, numbers and drawings. Education only, not for diagnosing a patient.</p>`;
}
function organsText() {
  $('#organs').innerHTML = LINKS.map((l) => `<details data-organ="${l.id}" ${state.organ === l.id ? 'open' : ''}><summary><span class="ic">${l.icon}</span>${esc(l.organ)}</summary>
    ${l.to ? `<p><b>${esc(l.organ.split(' (')[0])} → heart:</b> ${esc(l.to)}</p>` : ''}
    ${l.from ? `<p><b>Heart → ${esc(l.organ.split(' (')[0].toLowerCase())}:</b> ${esc(l.from)}</p>` : ''}
    ${l.link ? `<p><a href="${l.link.href}">${esc(l.link.text)}</a></p>` : ''}</details>`).join('');
  $$('#organs details').forEach((d) => d.addEventListener('toggle', () => { if (d.open) { state.organ = d.dataset.organ; $$('#organs details').forEach((o) => { if (o !== d) o.open = false; }); } else if (state.organ === d.dataset.organ) state.organ = null; highlight(); }));
}
// organ links: light up the related part of the heart
function highlight() {
  const L = LINKS.find((l) => l.id === state.organ), sh = L?.show || [];
  const glow = (mat, on, col = 0x4a3a08) => { mat.emissive.setHex(on ? col : 0x000000); };
  glow(MATS.pulmArt, sh.includes('pulm')); glow(MATS.atria, sh.includes('la')); glow(MATS.ventricles, sh.includes('lv') || sh.includes('rv'), 0x2a1a04);
  U.uHL.value = sh.includes('arteries') ? 1 : 0;
}
function ticks() {
  const names = state.cond === 'cad' ? ['Healthy', 'Plaque', 'Narrow', 'Severe', 'Attack'] : ['Healthy', 'Thick', 'Mild', 'Moderate', 'Severe'];
  $('#ticks').innerHTML = names.map((n, k) => `<button data-k="${k}">${n}</button>`).join('');
  $$('#ticks button').forEach((b) => b.addEventListener('click', () => setV(+b.dataset.k * 20 + 10)));
  $('#end-b').textContent = state.cond === 'cad' ? 'heart attack' : 'severe';
}
function pickers() {
  $('#arteries').innerHTML = Object.entries(ARTERIES).map(([k, a]) => `<button data-art="${k}" class="${k === state.art ? 'on' : ''}" title="${esc(a.long)}">${esc(a.label)}</button>`).join('');
  $('#sites').innerHTML = Object.entries(SITES).map(([k, a]) => `<button data-site="${k}" class="${k === state.site ? 'on' : ''}" ${state.art === 'lm' ? 'disabled' : ''}>${esc(a)}</button>`).join('');
  $$('[data-art]').forEach((b) => b.addEventListener('click', () => { state.art = b.dataset.art; buildExtras(); pickers(); apply(); }));
  $$('[data-site]').forEach((b) => b.addEventListener('click', () => { state.site = b.dataset.site; buildExtras(); pickers(); apply(); }));
}

// ---------- update ----------
function apply(treatChanged) {
  const s = stageOf(state.v), t = tOf(state.v), x = state.v / 20, tr = state.treat, cad = state.cond === 'cad';
  const opened = cad && (tr === 'stent' || tr === 'bypass') && s >= 2;
  $$('[data-cond]').forEach((b) => b.classList.toggle('on', b.dataset.cond === state.cond));
  $('#cad-only').hidden = !cad;
  document.documentElement.classList.toggle('as', !cad);
  if (cad) {
    const m = selMask(); U.uSel.value.set(...m); U.uFrom.value = state.art === 'lm' ? 0 : siteAlong(state.art, state.site);
    // short of blood: a hint late in severe narrowing (with effort), fully once blocked
    let isch = s === 3 ? 0.3 * ss(0, 1, t) : s === 4 ? ss(0, 0.12, t) : 0;
    let dead = s === 4 ? ss(0.2, 0.85, t) : 0, scar = s === 4 ? ss(0.85, 1, t) : 0;
    if (opened) { isch = 0; if (s === 4) { scar = Math.max(scar, dead * 0.85); dead = 0; } }
    U.uIsch.value = isch * (1 - scar); U.uDead.value = dead * (1 - scar); U.uScar.value = scar;
    U.uFlowCut.value = opened ? 0 : s === 4 ? 1 : s === 3 ? 0.55 * t + 0.25 : s === 2 ? 0.15 * t : 0;
    const n = narrowNow(), r = plaque?.userData.r || 0.15;
    if (plaque) { const k = s === 0 ? 0 : 1.08 + 0.3 * n + (s === 1 ? 0.08 * t : 0); plaque.visible = s >= 1 && !(tr === 'stent' && s >= 2); plaque.scale.set(r * k, r * (2.2 + 1.5 * n), r * k); }
    if (clot) { clot.visible = s === 4 && !(tr === 'stent'); clot.scale.set(r * 1.3, r * 2.0, r * 1.3); }
    if (stent) stent.visible = tr === 'stent' && s >= 2;
    if (graft) graft.visible = tr === 'bypass' && s >= 2;
    $('#end-a').textContent = 'healthy';
  } else {
    U.uSel.value.set(0, 0, 0, 0); U.uIsch.value = U.uDead.value = U.uScar.value = 0; U.uFlowCut.value = 0;
    const k = tr !== 'none' ? 0 : ss(0.8, 4.8, x);
    aorticMat.color.setRGB(lerp(0.80, 0.95, k), lerp(0.68, 0.93, k), lerp(0.53, 0.88, k));
    aorticMat.roughness = lerp(0.6, 0.85, k);
    if (tav) tav.visible = tr === 'tavi';
  }
  const inside = state.inside || !cad;
  for (const k of WALLS) { const mtl = MATS[k]; mtl.opacity = inside ? (k === 'atria' ? 0.16 : 0.22) : 1; mtl.depthWrite = !inside; }
  MATS.papillary.opacity = 1;
  valveMat.transparent = !cad; valveMat.opacity = cad ? 1 : 0.25; valveMat.depthWrite = cad;
  for (const k of ['aorta', 'pulmArt', 'pulmVein', 'cavae']) { const mtl = MATS[k]; mtl.transparent = !cad; mtl.opacity = cad ? 1 : 0.3; mtl.depthWrite = cad; }
  if (groups.cveins) groups.cveins.visible = state.veins && !(!cad);
  if (groups.cor) for (const c of groups.cor.children) c.visible = true;
  $('#inset').hidden = !state.inset;
  $('#inset-t').textContent = cad ? 'Inside the artery: lengthwise and across' : 'The aortic valve from above';
  $('#s').value = state.v;
  stageText();
  if (treatChanged) { /* keep the panel where it is */ }
}
function setV(v) { state.v = clamp(v, 0, 99.9); apply(); }
function setCond(c) {
  if (state.cond === c) return;
  state.cond = c; state.treat = 'none'; state.v = c === 'cad' ? 50 : 70;
  ticks(); buildExtras(); aboutText(); apply();
  view(c === 'cad' ? 'front' : 'valve');
}

// ---------- UI ----------
$('#s').addEventListener('input', (e) => setV(+e.target.value));
$$('[data-cond]').forEach((b) => b.addEventListener('click', () => setCond(b.dataset.cond)));
$$('.mv-views [data-view]').forEach((b) => b.addEventListener('click', () => view(b.dataset.view)));
const tog = (id, k) => { const b = $(id); b.setAttribute('aria-pressed', String(state[k])); b.addEventListener('click', () => { state[k] = !state[k]; b.setAttribute('aria-pressed', String(state[k])); apply(); }); };
tog('#t-inside', 'inside'); tog('#t-beat', 'beat'); tog('#t-flow', 'flow'); tog('#t-veins', 'veins'); tog('#t-labels', 'labels'); tog('#t-inset', 'inset');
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
  const step = (now) => { const v = v0 + (now - t0) / 1000 * 8; setV(Math.min(99.9, v)); if (v < 99.9) playT = requestAnimationFrame(step); else { playT = null; $('#play').setAttribute('aria-pressed', 'false'); } };
  playT = requestAnimationFrame(step);
});
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200); }
function link(patient) {
  const u = new URL(location.href); u.search = ''; u.hash = '';
  u.searchParams.set('c', state.cond); u.searchParams.set('s', state.v.toFixed(1));
  if (state.cond === 'cad') { u.searchParams.set('a', state.art); u.searchParams.set('w', state.site); }
  if (state.treat !== 'none') u.searchParams.set('t', state.treat);
  if (patient) u.searchParams.set('patient', '1');
  return u.toString();
}
$('#share').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link(true)); toast('Patient link copied'); } catch { prompt('Copy this link', link(true)); } });
$('#snap').addEventListener('click', () => {
  render(); const a = document.createElement('a'); a.download = `heart-${state.cond}-${stageOf(state.v) + 1}.png`;
  const c = document.createElement('canvas'), w = canvas.width, h = canvas.height; c.width = w; c.height = h + 60 * devicePixelRatio;
  const g = c.getContext('2d'); g.fillStyle = '#0b0f14'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0);
  if (state.inset) { const r = ic.getBoundingClientRect(), k = w / innerWidth; g.drawImage(ic, r.left * k, r.top * k, r.width * k, r.height * k); }
  const S = (state.cond === 'cad' ? CAD : AS)[stageOf(state.v)];
  const T = (state.cond === 'cad' ? CAD_TREAT : AS_TREAT)[state.treat];
  g.fillStyle = '#e9eef4'; g.font = `${15 * devicePixelRatio}px sans-serif`;
  g.fillText(`${state.cond === 'cad' ? `${ARTERIES[state.art].long}: ` : 'Aortic valve: '}${S.name}${state.treat !== 'none' ? `, ${T.label.toLowerCase()}` : ''}. Educational illustration, not a diagnosis.`, 14 * devicePixelRatio, h + 24 * devicePixelRatio);
  g.fillStyle = '#9aa7b6'; g.font = `${11 * devicePixelRatio}px sans-serif`;
  g.fillText('Anatomy: BodyParts3D, © The Database Center for Life Science, CC BY 4.0 (modified). Changes are illustrative.', 14 * devicePixelRatio, h + 46 * devicePixelRatio);
  a.href = c.toDataURL('image/png'); a.click();
});

// ---------- loop ----------
function render() { renderer.render(scene, camera); }
let lastInset = 0;
function frame(now) {
  if (anim) {
    const k = Math.min(1, (now - anim.t0) / 700), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(anim.from.p, anim.to.p, e); controls.target.lerpVectors(anim.from.t, anim.to.t, e); if (k >= 1) anim = null;
  }
  U.uTime.value = state.flow ? now / 1000 : 0;
  const b = state.beat ? beatPhase(now) : 0; heart.scale.setScalar(1 - 0.022 * b);
  controls.update(); render(); placeLabels();
  if (state.inset && now - lastInset > 33) { lastInset = now; if (state.cond === 'cad') drawArtery(now); else drawValve(now); }
  requestAnimationFrame(frame);
}

load().then(() => {
  ticks(); pickers(); buildExtras(); aboutText(); organsText();
  view(state.cond === 'cad' ? 'front' : 'valve', true);
  apply(); $('#loading').remove(); requestAnimationFrame(frame);
  if (QS.get('debug') === '1') { // centrelines, for checking the build
    const col = { lm: 0xffffff, lad: 0x00ff66, lcx: 0x33aaff, rca: 0xffaa00 };
    for (const [k, c] of Object.entries(man.centre)) heart.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), new THREE.LineBasicMaterial({ color: col[k], depthTest: false })));
  }
}).catch((e) => { console.error(e); $('#loading').textContent = 'Could not load the heart model.'; });

mountChat({
  extraContext: () => state.cond === 'cad'
    ? `Heart page, blocked coronary artery. Artery: ${ARTERIES[state.art].long}, ${SITES[state.site].toLowerCase()}. Stage: ${CAD[stageOf(state.v)].name} (${within(tOf(state.v))}). Treatment shown: ${CAD_TREAT[state.treat].label}.`
    : `Heart page, aortic stenosis. Stage: ${AS[stageOf(state.v)].name} (${within(tOf(state.v))}). Treatment shown: ${AS_TREAT[state.treat].label}.`,
  suggestions: () => ['How do I explain a stent to a patient?', 'What is the difference between angina and a heart attack?', 'How do kidneys and the heart affect each other?'],
});
