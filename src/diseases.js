// Bone and Joint Diseases page (diseases.html, v0.58.0-preview): pick a disease and move it through its stages on the
// whole skeleton. Joints it inflames glow (and swell), bones it changes are tinted, thickened, flattened or get holes, the
// spine can stiffen from the bottom up, and the bone health shader thins the bones. The panel tells the story of each
// stage in plain words, lists where it strikes (tap to fly there), and has details for patients and, for clinicians
// only, codes, criteria and staging. Text and patterns: diseases-data.js (for doctor review).
// Model: the BodyParts3D skeleton pack of the whole body (public/body/skeleton.dat), metres, +Y up, +Z front, the
// body's right side at -X.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import './style.css';
import './spine-move.css';
import './liver.css';
import './diseases.css';
import { APP_VERSION } from './version.js';
import { lockPageZoom, tapStart, isTap, fingerPick } from './touch.js';
import { mountChat } from './chat.js';
import { BONE_LOSS, patchBoneHealth } from './bone-health.js';
import { DISEASES, GROUPS } from './diseases-data.js';
lockPageZoom();
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
$('#version').textContent = `v${APP_VERSION}`;
const QS = new URLSearchParams(location.search);
const PATIENT = QS.get('patient') === '1';
document.documentElement.classList.toggle('patient', PATIENT);

for (const d of DISEASES) for (const it of d.items) if (it.fuse && it.from == null) it.from = it.fuse[0];
const byId = Object.fromEntries(DISEASES.map((d) => [d.id, d]));
const state = { d: byId[QS.get('d')] ? QS.get('d') : 'ra', s: 0, tab: 'stage' };
{ const s = parseFloat(QS.get('s')); state.s = Number.isFinite(s) ? clamp(s, 0, byId[state.d].stages.length - 0.01) : 0.6; }
const dis = () => byId[state.d];
const stageIdx = () => Math.min(dis().stages.length - 1, Math.floor(state.s));

// ---------- renderer ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.5, 3, 2.5); scene.add(key);
const rim = new THREE.DirectionalLight(0x9fc4ff, 0.7); rim.position.set(-2, 1.5, -2.5); scene.add(rim);
const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.09; controls.minDistance = 0.12; controls.maxDistance = 10;
controls.screenSpacePanning = true;
const VIEWS = { front: [0, 0.05, 1], back: [0, 0.05, -1], right: [-1, 0.05, 0.12], left: [1, 0.05, 0.12] };
const REGIONS = {
  whole: [[0, 0.9, 0], 3.5], head: [[0, 1.52, 0.02], 0.75], spine: [[0, 1.12, -0.04], 1.5], hands: [[0, 0.83, 0.02], 1.35],
  hipsknees: [[0, 0.7, 0.02], 1.4], feet: [[0, 0.06, 0.05], 0.85],
};
// the panel covers the left side (wide screens) or the lower part (phones): move the picture into the free space
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const tall = w < h * 0.9;
  camera.fov = tall ? 40 : 30;
  const panel = $('#panel'), folded = panel.classList.contains('folded');
  if (!tall && w > 760) { const P = folded ? 0 : panel.offsetWidth + 16; camera.setViewOffset(w + P, h, 0, 0, w, h); }
  else { const top = $('.mv-views').getBoundingClientRect().bottom || 0, Q = Math.max(0, Math.round((folded ? 0 : panel.offsetHeight) - 0.85 * top)); camera.setViewOffset(w, h + Q, 0, Q, w, h); }
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

let anim = null;
function flyTo(target, dist, dir) {
  const d = (dir ? new THREE.Vector3(...dir) : camera.position.clone().sub(controls.target)).normalize();
  anim = { from: { p: camera.position.clone(), t: controls.target.clone() }, to: { t: target.clone(), p: target.clone().add(d.multiplyScalar(dist)) }, t0: performance.now() };
}
const tallK = (id) => (innerWidth < innerHeight ? (id === 'whole' ? 2.7 : id === 'hands' ? 2 : 1.5) : 1);
function goRegion(id, dir) { const r = REGIONS[id]; flyTo(new THREE.Vector3(...r[0]), r[1] * tallK(id), dir || VIEWS.front); }

// ---------- skeleton ----------
const SK = { info: null, mesh: null, state: null, fx: null, tex: null, fxTex: null, byName: new Map(), wpos: null };
const MAXH = 64;
const U = {
  uHS: { value: Array.from({ length: MAXH }, () => new THREE.Vector4(0, -9, 0, 0.001)) }, // world centre, radius
  uHK: { value: Array.from({ length: MAXH }, () => new THREE.Vector4()) }, // strength, colour B, swell, holes
  uColA: { value: new THREE.Color() }, uColB: { value: new THREE.Color() }, uTime: { value: 0 },
};
const HOT_GLSL = /* glsl */`
uniform vec4 uHS[${MAXH}]; uniform vec4 uHK[${MAXH}];
// a: glow in colour A, b: glow in colour B, swell (+ out, - in), holes
vec4 dzHot(vec3 w) {
  vec4 o = vec4(0.0);
  for (int i = 0; i < ${MAXH}; i++) {
    vec4 k = uHK[i]; if (k.x <= 0.0 && k.w <= 0.0 && k.z == 0.0) continue;
    float d = distance(w, uHS[i].xyz), r = uHS[i].w;
    float f = 1.0 - smoothstep(0.55 * r, 1.15 * r, d);
    if (f <= 0.0) continue;
    o.x = max(o.x, f * k.x * (1.0 - k.y)); o.y = max(o.y, f * k.x * k.y);
    o.z += f * k.z; o.w = max(o.w, f * k.w);
  }
  return o;
}
vec3 dzHash(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
float dzCell(vec3 p) {
  vec3 i = floor(p), f = fract(p); float d1 = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z)), o = g + 0.2 + 0.6 * dzHash(i + g) - f; d1 = min(d1, dot(o, o));
  }
  return sqrt(d1);
}
`;
function makeMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.4 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uState: { value: SK.tex }, uFx: { value: SK.fxTex }, uTexW: { value: SK.tex.image.width } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aPart; uniform sampler2D uState; uniform sampler2D uFx; uniform float uTexW;
        uniform vec3 uColA; uniform vec3 uColB; uniform float uTime;
        varying vec4 vState; varying vec4 vFx; varying vec3 vW; varying vec4 vHot;
        ${HOT_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float pi = aPart; vec2 uvS = vec2((mod(pi, uTexW) + 0.5) / uTexW, (floor(pi / uTexW) + 0.5) / float(textureSize(uState, 0).y));
        vState = texture2D(uState, uvS); vFx = texture2D(uFx, uvS);
        vec3 w0 = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec4 hot = dzHot(w0); vHot = hot;
        // swelling or collapse, in metres along the surface normal; turned back into the stretched model units
        float sw = (vFx.g * 2.0 - 1.0) * 0.004 + clamp(hot.z, -1.5, 2.0) * 0.0025;
        vec3 sc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        transformed += normalize(objectNormal) * sw / sc;
        vW = (modelMatrix * vec4(transformed, 1.0)).xyz;
        if (vState.a < 0.1) transformed = vec3(0.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uColA; uniform vec3 uColB; uniform float uTime;
        varying vec4 vState; varying vec4 vFx; varying vec3 vW; varying vec4 vHot;
        vec3 dzHash(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
        float dzCell(vec3 p) {
          vec3 i = floor(p), f = fract(p); float d1 = 9.0;
          for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec3 g = vec3(float(x), float(y), float(z)), o = g + 0.2 + 0.6 * dzHash(i + g) - f; d1 = min(d1, dot(o, o));
          }
          return sqrt(d1);
        }`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `if (vState.a < 0.1) discard;
        vec4 diffuseColor = vec4( diffuse * vState.rgb, opacity );
        float pulse = 0.8 + 0.2 * sin(uTime * 2.6);
        // whole-bone tint (r = amount, a = colour B)
        vec3 tintC = mix(uColA, uColB, step(0.5, vFx.a));
        diffuseColor.rgb = mix(diffuseColor.rgb, tintC, 0.72 * vFx.r);
        // joint glows
        diffuseColor.rgb *= 0.86; // unaffected bone a little dimmer, so the glows stand out
        diffuseColor.rgb = mix(diffuseColor.rgb, uColA * 0.9, min(1.0, 1.1 * vHot.x));
        diffuseColor.rgb = mix(diffuseColor.rgb, uColB, min(1.0, 1.1 * vHot.y));
        // holes: erosions and punched-out lesions
        float holes = max(vFx.b, vHot.w);
        if (holes > 0.01) {
          float c = dzCell(vW * 160.0);
          float spot = 1.0 - smoothstep(0.16 + 0.2 * holes, 0.24 + 0.2 * holes, c);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.06, 0.05), 0.9 * spot * min(1.0, holes * 1.4));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uColA * (0.75 * vHot.x * pulse + 0.18 * vFx.r * (1.0 - step(0.5, vFx.a)));
        totalEmissiveRadiance += uColB * (0.4 * vHot.y * pulse + 0.10 * vFx.r * step(0.5, vFx.a));`);
  };
  mat.customProgramCacheKey = () => 'dz1';
  patchBoneHealth(mat, { world: true, unit: 0.01, boneOnly: 'step(vState.b + 0.08, vState.r) * step(0.5, vState.g + 0.2)' });
  return mat;
}
function baseColor(name) {
  const n = name.toLowerCase(), c = new THREE.Color(0xe8dcc0);
  if (/cartilage|disk|disc\b/.test(n)) c.set(0xb8cddd);
  else if (/tooth|incisor|molar|canine|premolar/.test(n)) c.set(0xf4f1e6);
  else if (/gingiva/.test(n)) c.set(0xd9827c);
  else if (/fibularis|tibialis|iliotibial|subscapularis|levator/.test(n)) c.set(0x9a3a33); // muscles stored in this pack
  return c;
}
async function loadSkeleton() {
  const base = import.meta.env.BASE_URL;
  const manifest = await (await fetch(`${base}body/manifest.json`)).json();
  const info = manifest.packs.find((p) => p.id === 'skeleton'); SK.info = info;
  let buf = await (await fetch(`${base}body/${info.file}`)).arrayBuffer();
  const u8 = new Uint8Array(buf, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const L = info.layout, g = new THREE.BufferGeometry();
  const pos = new Uint16Array(buf, L.pos, info.nv * 3);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3, true));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, L.nrm, info.nv * 3), 3, true));
  g.setAttribute('aPart', new THREE.BufferAttribute(new Uint16Array(buf, L.pid, info.nv), 1, false));
  const local = new Uint16Array(buf, L.idx, info.nt * 3), idx = new Uint32Array(info.nt * 3);
  for (const p of info.parts) for (const [v0, , t0, tc] of p.pieces || [[p.v0, p.vc, p.t0, p.tc]]) { const a = t0 * 3, b = a + tc * 3; for (let i = a; i < b; i++) idx[i] = local[i] + v0; }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const min = new THREE.Vector3().fromArray(info.min), size = new THREE.Vector3().fromArray(info.max).sub(min);
  // world positions, for finding joints
  SK.wpos = new Float32Array(info.nv * 3);
  for (let i = 0; i < info.nv; i++) for (let c = 0; c < 3; c++) SK.wpos[i * 3 + c] = min.getComponent(c) + (pos[i * 3 + c] / 65535) * size.getComponent(c);
  const n = info.parts.length, w = Math.min(1024, n), h = Math.ceil(n / w);
  SK.state = new Uint8Array(w * h * 4); SK.fx = new Uint8Array(w * h * 4);
  SK.base = info.parts.map((p) => baseColor(p.name));
  info.parts.forEach((p, i) => {
    const c = SK.base[i]; SK.state.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); SK.fx.set([0, 128, 0, 0], i * 4);
    if (!SK.byName.has(p.name)) SK.byName.set(p.name, []); SK.byName.get(p.name).push(i);
  });
  SK.tex = new THREE.DataTexture(SK.state, w, h, THREE.RGBAFormat); SK.tex.needsUpdate = true;
  SK.fxTex = new THREE.DataTexture(SK.fx, w, h, THREE.RGBAFormat); SK.fxTex.needsUpdate = true;
  const mesh = new THREE.Mesh(g, makeMaterial());
  mesh.position.copy(min); mesh.scale.copy(size);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), 0.9); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1));
  scene.add(mesh); SK.mesh = mesh;
  // hide the larynx and nose cartilages and the few muscles stored with the skeleton: this page is about bones and joints
  info.parts.forEach((p, i) => { if (/fibularis|tibialis|iliotibial|subscapularis|levator|arytenoid|corniculate|cuneiform cartilage|alar cartilage|cricoid|thyroid cartilage|gingiva/i.test(p.name)) SK.state[i * 4 + 3] = 0; });
  SK.tex.needsUpdate = true;
  (window.requestIdleCallback || setTimeout)(() => { if (!g.boundsTree) g.boundsTree = new MeshBVH(g, { indirect: true }); });
}

// ---------- joints and sites ----------
// pair: [bone A, bone B, radius m]: the glow sits where the two bones come closest; point: [bone, [toward the
// midline, up, front] as fractions of the bone's box, radius]. {S} = Right/Left, {s} = right/left.
const FING = { 2: 'index finger', 3: 'middle finger', 4: 'ring finger', 5: 'little finger' };
const TOE = { 2: 'second toe', 3: 'third toe', 4: 'fourth toe', 5: 'little toe' };
const ORD = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth' };
const SITES = {
  tmj: { pair: ['Mandible', '{S} temporal bone', 0.012], name: 'jaw joint' },
  shoulder: { point: ['{S} humerus', [0.72, 0.95, 0.45], 0.036], name: 'shoulder' },
  ac: { pair: ['{S} clavicle', '{S} scapula', 0.015], name: 'AC joint (top of the shoulder)' },
  sc: { pair: ['{S} clavicle', 'Manubrium', 0.015], name: 'collarbone-breastbone joint' },
  elbow: { pair: ['{S} humerus', '{S} ulna', 0.028], name: 'elbow' },
  olecranon: { point: ['{S} ulna', [0.5, 0.97, 0.1], 0.018], name: 'point of the elbow' },
  wrist: { pair: ['{S} radius', '{S} lunate', 0.025], name: 'wrist' },
  carpal: { point: ['{S} capitate', [0.5, 0.5, 0.9], 0.02], name: 'carpal tunnel' },
  palm: { point: ['{S} fourth metacarpal bone', [0.5, 0.5, 1], 0.02], name: 'palm' },
  cmc1: { pair: ['{S} trapezium', '{S} first metacarpal bone', 0.012], name: 'base of the thumb' },
  mcp1: { pair: ['{S} first metacarpal bone', 'Proximal phalanx of {s} thumb', 0.011], name: 'thumb knuckle' },
  ip1: { pair: ['Proximal phalanx of {s} thumb', 'Distal phalanx of {s} thumb', 0.009], name: 'thumb end joint' },
  hip: { pair: ['{S} femur', '{S} hip bone', 0.042], name: 'hip' },
  si: { pair: ['Sacrum', '{S} hip bone', 0.032], name: 'sacroiliac joint' },
  pubis: { pair: ['Right hip bone', 'Left hip bone', 0.022], name: 'pubic joint', mid: true },
  knee: { pair: ['{S} femur', '{S} tibia', 0.045], name: 'knee' },
  ankle: { pair: ['{S} tibia', '{S} talus', 0.028], name: 'ankle' },
  chopart: { pair: ['{S} talus', 'Navicular bone of {s} foot', 0.022], name: 'middle of the foot (Chopart)' },
  lisfranc: { pair: ['{S} second metatarsal bone', '{S} intermediate cuneiform bone', 0.022], name: 'middle of the foot (Lisfranc)' },
  heel: { point: ['{S} calcaneus', [0.5, 0.55, 0.0], 0.02], name: 'heel' },
  sole1: { point: ['{S} first metatarsal bone', [0.5, 0.05, 0.95], 0.016], name: 'ball of the foot' },
  sole5: { point: ['{S} fifth metatarsal bone', [0.5, 0.05, 0.95], 0.014], name: 'outer ball of the foot' },
  femhead: { point: ['{S} femur', [0.9, 0.97, 0.5], 0.028], name: 'ball of the hip' },
  femneck: { point: ['{S} femur', [0.72, 0.925, 0.5], 0.024], name: 'neck of the thigh bone' },
  humhead: { point: ['{S} humerus', [0.75, 0.96, 0.4], 0.024], name: 'ball of the shoulder' },
  proxhum: { point: ['{S} humerus', [0.5, 0.9, 0.5], 0.026], name: 'top of the upper arm bone' },
  distrad: { point: ['{S} radius', [0.5, 0.04, 0.5], 0.02], name: 'end of the forearm bone (wrist)' },
  medcondyle: { point: ['{S} femur', [0.72, 0.03, 0.5], 0.018], name: 'inner knob of the thigh bone' },
  taldome: { point: ['{S} talus', [0.5, 0.95, 0.5], 0.015], name: 'top of the ankle bone (talus)' },
  distfem: { point: ['{S} femur', [0.5, 0.12, 0.5], 0.03], name: 'lower end of the thigh bone' },
  proxtib: { point: ['{S} tibia', [0.5, 0.9, 0.5], 0.03], name: 'top of the shin bone' },
};
for (const k of [2, 3, 4, 5]) {
  SITES[`mcp${k}`] = { pair: [`{S} ${ORD[k]} metacarpal bone`, `Proximal phalanx of {s} ${FING[k]}`, 0.011], name: `${FING[k]} knuckle` };
  SITES[`pip${k}`] = { pair: [`Proximal phalanx of {s} ${FING[k]}`, `Middle phalanx of {s} ${FING[k]}`, 0.009], name: `middle joint of the ${FING[k]}` };
  SITES[`dip${k}`] = { pair: [`Middle phalanx of {s} ${FING[k]}`, `Distal phalanx of {s} ${FING[k]}`, 0.008], name: `end joint of the ${FING[k]}` };
  SITES[`mtp${k}`] = { pair: [`{S} ${ORD[k]} metatarsal bone`, `Proximal phalanx of {s} ${TOE[k]}`, 0.011], name: `base of the ${TOE[k]}` };
}
SITES.mtp1 = { pair: ['{S} first metatarsal bone', 'Proximal phalanx of {s} big toe', 0.014], name: 'base of the big toe' };
const sided = (t, side) => t.replace('{S}', side === 'L' ? 'Left' : 'Right').replace('{s}', side === 'L' ? 'left' : 'right');
const partsNamed = (name) => SK.byName.get(name) || [];
function vertsOf(i) { const p = SK.info.parts[i]; const out = []; for (const [v0, vc] of p.pieces || [[p.v0, p.vc]]) out.push([v0, vc]); return out; }
function sample(name, max = 500) {
  const out = []; for (const i of partsNamed(name)) for (const [v0, vc] of vertsOf(i)) { const st = Math.max(1, Math.floor(vc / max)); for (let v = v0; v < v0 + vc; v += st) out.push(v); }
  return out;
}
function boxOf(name) {
  const b = new THREE.Box3(), v3 = new THREE.Vector3();
  for (const i of partsNamed(name)) for (const [v0, vc] of vertsOf(i)) for (let v = v0; v < v0 + vc; v++) b.expandByPoint(v3.fromArray(SK.wpos, v * 3));
  return b;
}
const siteCache = new Map();
// a site on one side: { c: Vector3 world centre, r } or null if the bones are missing
function siteAt(key, side) {
  const ck = `${key}:${side}`; if (siteCache.has(ck)) return siteCache.get(ck);
  const s = SITES[key]; let out = null;
  if (s?.pair) {
    const A = sample(sided(s.pair[0], side)), B = sample(sided(s.pair[1], side)), W = SK.wpos;
    let best = Infinity, ba = -1, bb = -1;
    for (const a of A) { const ax = W[a * 3], ay = W[a * 3 + 1], az = W[a * 3 + 2]; for (const b of B) { const dx = W[b * 3] - ax, dy = W[b * 3 + 1] - ay, dz = W[b * 3 + 2] - az, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; ba = a; bb = b; } } }
    if (ba >= 0) out = { c: new THREE.Vector3().fromArray(W, ba * 3).add(new THREE.Vector3().fromArray(W, bb * 3)).multiplyScalar(0.5), r: s.pair[2] };
  } else if (s?.point) {
    const b = boxOf(sided(s.point[0], side));
    if (!b.isEmpty()) {
      const [m, fy, fz] = s.point[1], fx = side === 'L' ? 1 - m : m; // right side: the midline is toward +X
      out = { c: new THREE.Vector3(b.min.x + fx * (b.max.x - b.min.x), b.min.y + fy * (b.max.y - b.min.y), b.min.z + fz * (b.max.z - b.min.z)), r: s.point[2] };
    }
  }
  siteCache.set(ck, out); return out;
}
const sidesOf = (it) => (it.side === 'mid' ? ['R'] : it.side === 'R' ? ['R'] : it.side === 'L' ? ['L'] : ['R', 'L']);
const partSides = (it) => (it.side === 'mid' ? ['R'] : sidesOf(it));
function partsOf(it) { const out = new Set(); for (const sd of partSides(it)) for (const n of it.parts) for (const i of partsNamed(sided(n, sd))) out.add(i); return [...out]; }

// spine, bottom up: each vertebra with the disc below it
const VORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const cap = (t) => t[0].toUpperCase() + t.slice(1);
function spineChain(region) {
  const out = [];
  const add = (v, disc, reg) => out.push({ v: partsNamed(v), d: partsNamed(disc), reg });
  for (let k = 5; k >= 1; k--) add(`${cap(VORD[k - 1])} lumbar vertebra`, `Intervertebral disk of ${VORD[k - 1]} lumbar vertebra`, 'lumbar');
  for (let k = 12; k >= 1; k--) add(`${cap(VORD[k - 1])} thoracic vertebra`, k === 12 ? 'Intervertebral disk' : `Intervertebral disk of ${VORD[k - 1]} thoracic vertebra`, 'thoracic');
  for (let k = 7; k >= 3; k--) add(`${cap(VORD[k - 1])} cervical vertebra`, `Intervertebral disk of ${VORD[k - 1]} cervical vertebra`, 'cervical');
  add('Axis', 'Intervertebral disk of axis', 'cervical');
  return region === 'thoracic' ? out.filter((x) => x.reg === 'thoracic') : out;
}

// ---------- apply the disease at the slider position ----------
const itemOn = (it, s) => ss(it.from, it.from + 0.55, s);
function apply() {
  const d = dis(), s = state.s;
  U.uColA.value.set(d.colA); U.uColB.value.set(d.colB);
  // reset parts
  const n = SK.info.parts.length;
  for (let i = 0; i < n; i++) { const c = SK.base[i]; SK.state[i * 4] = c.r * 255; SK.state[i * 4 + 1] = c.g * 255; SK.state[i * 4 + 2] = c.b * 255; SK.fx.set([0, 128, 0, 0], i * 4); }
  let h = 0;
  const fxMax = (i, r, g, b, a) => {
    const o = i * 4; SK.fx[o] = Math.max(SK.fx[o], r); if (g !== 128) SK.fx[o + 1] = g; SK.fx[o + 2] = Math.max(SK.fx[o + 2], b); if (r > 0 || b > 0) SK.fx[o + 3] = a;
  };
  for (const it of d.items) {
    const f = itemOn(it, s); if (f <= 0) continue;
    const k = it.k ?? 1, colB = it.col === 'B' ? 1 : 0, swell = it.swell ?? (it.parts ? 0 : 0.8), holes = it.holes ?? 0;
    if (it.at) {
      for (const key of it.at.split(' ')) for (const sd of (SITES[key]?.mid ? ['R'] : sidesOf(it))) {
        const site = siteAt(key, sd); if (!site || h >= MAXH) continue;
        U.uHS.value[h].set(site.c.x, site.c.y, site.c.z, site.r);
        U.uHK.value[h].set(k * f, colB, swell * f, holes * f); h++;
      }
    }
    if (it.parts) for (const i of partsOf(it)) fxMax(i, Math.round(255 * k * f), clamp(Math.round(128 + 127 * (swell * f) / 2), 0, 255), Math.round(255 * holes * f), colB ? 255 : 0);
    if (it.fuse) {
      // fused segments turn ochre (bony bridges); the vertebrae just above the fused part are inflamed (colour A)
      const chain = spineChain(it.region), lvl = ss(it.fuse[0], it.fuse[1], s) * chain.length, fusedC = new THREE.Color(0xd2a24c);
      const paint = (i, t) => { const c = SK.base[i].clone().lerp(fusedC, t); SK.state[i * 4] = c.r * 255; SK.state[i * 4 + 1] = c.g * 255; SK.state[i * 4 + 2] = c.b * 255; };
      chain.forEach((x, j) => {
        const fused = clamp(lvl - j, 0, 1);
        for (const i of x.d) paint(i, fused);
        for (const i of x.v) paint(i, 0.55 * clamp(lvl - j + 0.5, 0, 1));
        const front = it.region ? 0 : Math.max(0, 1 - Math.abs(lvl - j - 0.5) / 2.2) * (lvl > 0.05 && lvl < chain.length - 0.05 ? 1 : 0);
        for (const i of x.v) fxMax(i, Math.round(150 * front), 128, 0, 0);
      });
    }
  }
  for (; h < MAXH; h++) U.uHK.value[h].set(0, 0, 0, 0);
  SK.tex.needsUpdate = true; SK.fxTex.needsUpdate = true;
  // thinner bone
  const bl = d.boneLoss;
  if (bl) { const i = Math.min(bl.length - 1, Math.floor(s)), prev = i ? bl[i - 1] : 0; BONE_LOSS.value = prev + (bl[i] - prev) * ss(0, 0.55, s - i); } else BONE_LOSS.value = 0;
  renderPanel();
}

// ---------- panel ----------
const sel = $('#disease');
sel.innerHTML = GROUPS.map((g) => `<optgroup label="${esc(g)}">${DISEASES.filter((d) => d.group === g).map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</optgroup>`).join('');
sel.addEventListener('change', () => setDisease(sel.value));
function setDisease(id, s = 0.6) {
  state.d = id; state.s = s; sel.value = id; stopPlay();
  apply(); goRegion('whole');
}
function itemCenter(it) {
  const pts = [];
  if (it.at) for (const key of it.at.split(' ')) { const sd = sidesOf(it)[0]; const st = siteAt(key, SITES[key]?.mid ? 'R' : sd); if (st) pts.push(st.c); }
  if (it.parts) for (const i of partsOf(it).filter((i) => it.side !== 'both' || !/\bleft\b/i.test(SK.info.parts[i].name))) pts.push(new THREE.Vector3(...SK.info.parts[i].c));
  if (it.fuse) for (const x of spineChain(it.region)) for (const i of x.v) pts.push(new THREE.Vector3(...SK.info.parts[i].c));
  if (!pts.length) return null;
  const b = new THREE.Box3().setFromPoints(pts), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length();
  return { c, dist: clamp(r * 1.9 + 0.32, 0.38, 2.6) };
}
function renderPanel() {
  const d = dis(), si = stageIdx();
  $('#d-short').textContent = d.short;
  $('#stages').innerHTML = d.stages.map((st, i) => `<button data-st="${i}" class="${i === si ? 'on' : ''}" aria-pressed="${i === si}">${i + 1}. ${esc(st.name)}</button>`).join('');
  $$('#stages [data-st]').forEach((b) => b.addEventListener('click', () => { stopPlay(); state.s = +b.dataset.st + 0.6; syncSlider(); apply(); }));
  syncSlider();
  $('#status').innerHTML = `<p class="say"><b>Stage ${si + 1} of ${d.stages.length}: ${esc(d.stages[si].name)}.</b> ${esc(d.stages[si].say)}</p>`;
  // where it strikes
  const rows = d.items.filter((it) => it.label).map((it, j) => {
    const on = itemOn(it, state.s) > 0.05;
    return `<li class="${on ? 'on' : 'later'}"><button data-it="${d.items.indexOf(it)}" title="Show it close up"><i class="dot ${it.fuse ? 'f' : it.col === 'B' ? 'b' : 'a'}"></i>${esc(it.label)}${on ? '' : ` <small>(from stage ${Math.floor(it.from) + 1})</small>`}</button></li>`;
  }).join('');
  $('#where').innerHTML = rows;
  $$('#where [data-it]').forEach((b) => b.addEventListener('click', () => {
    const it = d.items[+b.dataset.it]; const ic = itemCenter(it); if (!ic) return;
    const back = it.at && /heel|olecranon/.test(it.at) ? VIEWS.back : null;
    flyTo(ic.c, ic.dist, back || dirFor(ic.c));
    if (itemOn(it, state.s) <= 0.05) { stopPlay(); state.s = it.from + 0.6; syncSlider(); apply(); }
    showTap(it.label, it.say || '');
  }));
  document.documentElement.style.setProperty('--dz-a', `#${new THREE.Color(d.colA).getHexString()}`);
  document.documentElement.style.setProperty('--dz-b', `#${new THREE.Color(d.colB).getHexString()}`);
  // details
  const D = d.details;
  $('#details').innerHTML = `<h3>${esc(d.name)}</h3>
    <dl class="dz-dl">
      <dt>Who gets it</dt><dd>${esc(D.who)}</dd>
      <dt>How it feels</dt><dd>${esc(D.feel)}</dd>
      <dt>Tests</dt><dd>${esc(D.tests)}</dd>
      <dt>Treatment</dt><dd>${esc(D.treat)}</dd>
      <dt class="urgent">See a doctor urgently if</dt><dd class="urgent">${esc(D.urgent)}</dd>
    </dl>
    ${d.links?.length ? `<div class="row dz-links"><span class="q">Close up:</span>${d.links.map((l) => `<a class="btn" href="${l.url}${PATIENT ? '&patient=1' : ''}">${esc(l.label)}</a>`).join('')}</div>` : ''}
    <p class="small">Simplified illustration for explaining. Real disease varies from person to person: your own doctor can tell you which joints and stage apply to you.</p>`;
  const C = d.doc;
  $('#doc').innerHTML = `<table class="lv-t"><tbody>
      <tr><th>Codes</th><td>${esc(C.codes)}</td></tr>
      <tr><th>Criteria</th><td>${esc(C.criteria)}</td></tr>
      <tr><th>Staging and scores</th><td>${esc(C.staging)}</td></tr>
      <tr><th>About this drawing</th><td>${esc(C.notes)}</td></tr>
      <tr><th>Sources</th><td>${esc(C.sources)}</td></tr></tbody></table>
    <p class="review">For rheumatologist / orthopaedic review: patterns, wording, codes and criteria. '?' = not yet checked against the source. Education only, not for diagnosing or staging a patient.</p>`;
}
function dirFor(c) { // look from the front, a little toward the side the target is on
  return [c.x < -0.03 ? -0.45 : c.x > 0.03 ? 0.45 : 0.15, 0.12, 1];
}
const slider = $('#s');
function syncSlider() { const n = dis().stages.length; slider.max = String(n - 0.01); slider.value = String(state.s); $('#s-o').textContent = `stage ${stageIdx() + 1}`; }
slider.addEventListener('input', () => { stopPlay(); state.s = +slider.value; apply(); });
let playT = null;
function stopPlay() { if (playT) cancelAnimationFrame(playT); playT = null; $('#play').setAttribute('aria-pressed', 'false'); $('#play').textContent = 'Play'; }
$('#play').addEventListener('click', () => {
  if (playT) return stopPlay();
  const n = dis().stages.length, s0 = state.s >= n - 0.1 ? 0 : state.s, t0 = performance.now();
  $('#play').setAttribute('aria-pressed', 'true'); $('#play').textContent = 'Pause';
  const step = (now) => {
    state.s = Math.min(n - 0.01, s0 + (now - t0) / 1000 * 0.28);
    apply();
    if (state.s < n - 0.01) playT = requestAnimationFrame(step); else stopPlay();
  };
  playT = requestAnimationFrame(step);
});
$$('.tabs [role=tab]').forEach((b) => b.addEventListener('click', () => {
  state.tab = b.dataset.tab;
  $$('.tabs [role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  $$('.tab[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== state.tab; });
}));
$('#fold').addEventListener('click', () => { const p = $('#panel'); const f = p.classList.toggle('folded'); $('#fold').setAttribute('aria-expanded', String(!f)); $('#fold').textContent = f ? '▴' : '▾'; resize(); });
$$('[data-view]').forEach((b) => b.addEventListener('click', () => flyTo(controls.target.clone(), camera.position.distanceTo(controls.target), VIEWS[b.dataset.view])));
$('#region').addEventListener('change', (e) => { if (e.target.value) goRegion(e.target.value); e.target.value = ''; });
$('#reset').addEventListener('click', () => goRegion('whole'));

function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200); }
function link(patient) {
  const u = new URL(location.href); u.search = ''; u.hash = '';
  u.searchParams.set('d', state.d); u.searchParams.set('s', state.s.toFixed(1)); if (patient) u.searchParams.set('patient', '1');
  return u.toString();
}
$('#share').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link(true)); toast('Patient link copied'); } catch { prompt('Copy this link', link(true)); } });
$('#snap').addEventListener('click', () => {
  render(); const a = document.createElement('a'); a.download = `${state.d}-stage-${stageIdx() + 1}.png`;
  const w = canvas.width, h = canvas.height, k = devicePixelRatio, c = document.createElement('canvas'); c.width = w; c.height = h + 60 * k;
  const g = c.getContext('2d'); g.fillStyle = '#0b0f14'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0);
  g.fillStyle = '#e9eef4'; g.font = `${15 * k}px sans-serif`;
  g.fillText(`${dis().name}, stage ${stageIdx() + 1}: ${dis().stages[stageIdx()].name}. Educational illustration, not a diagnosis.`, 14 * k, h + 24 * k);
  g.fillStyle = '#9aa7b6'; g.font = `${11 * k}px sans-serif`;
  g.fillText('Skeleton: BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Disease patterns are simplified.', 14 * k, h + 46 * k);
  a.href = c.toDataURL('image/png'); a.click();
});

// ---------- tap: what the disease does here ----------
function showTap(title, text) {
  const el = $('#tap'); $('#tap-h').textContent = title; $('#tap-p').textContent = text; $('#tap-p').hidden = !text; el.hidden = false;
}
$('#tap-x').addEventListener('click', () => { $('#tap').hidden = true; });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function hitAt(x, y) {
  if (!SK.mesh) return null;
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  if (!SK.mesh.geometry.boundsTree) SK.mesh.geometry.boundsTree = new MeshBVH(SK.mesh.geometry, { indirect: true });
  for (const hit of ray.intersectObject(SK.mesh, false)) {
    const f = hit.faceIndex, parts = SK.info.parts; let lo = 0, hi = parts.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (parts[m].t0 <= f) lo = m; else hi = m - 1; }
    if (SK.state[lo * 4 + 3] === 0) continue;
    return { part: lo, p: hit.point };
  }
  return null;
}
function describe(hit) {
  const d = dis(), s = state.s, name = SK.info.parts[hit.part].name;
  // the nearest active joint glow
  let best = null;
  for (const it of d.items) {
    if (itemOn(it, s) <= 0.05) continue;
    if (it.at) for (const key of it.at.split(' ')) for (const sd of (SITES[key]?.mid ? ['R'] : sidesOf(it))) {
      const st = siteAt(key, sd); if (!st) continue; const dd = st.c.distanceTo(hit.p) / st.r;
      if (dd < 1.25 && (!best || dd < best.dd)) best = { dd, it, where: `${SITES[key].mid ? '' : sd === 'L' ? 'Left ' : 'Right '}${SITES[key].name}` };
    }
  }
  if (!best) for (const it of d.items) if (itemOn(it, s) > 0.05 && it.parts && partsOf(it).includes(hit.part)) { best = { it, where: name }; break; }
  if (!best) for (const it of d.items) if (itemOn(it, s) > 0.05 && it.fuse && spineChain(it.region).some((x) => x.v.includes(hit.part) || x.d.includes(hit.part))) { best = { it, where: name }; break; }
  if (best) {
    const it = best.it, label = it.label || d.items.slice(0, d.items.indexOf(it)).reverse().find((x) => x.label)?.label || '';
    showTap(cap(best.where), `${label ? `${label}. ` : ''}${it.say || ''}`.trim());
  } else showTap(name, `Not affected by ${d.name.toLowerCase().replace(/[:(].*$/, '').trim()} at this stage in this picture.`);
}
let down = null;
canvas.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; down = tapStart(e); anim = null; });
canvas.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || !e.isPrimary) return;
  if (isTap(down, e)) { const near = fingerPick(e.clientX, e.clientY, down.touch, hitAt); if (near) describe(near.hit); else $('#tap').hidden = true; }
  down = null;
});

// ---------- loop ----------
function render() { renderer.render(scene, camera); }
function frame(now) {
  if (anim) {
    const k = Math.min(1, (now - anim.t0) / 750), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(anim.from.p, anim.to.p, e); controls.target.lerpVectors(anim.from.t, anim.to.t, e); if (k >= 1) anim = null;
  }
  U.uTime.value = now / 1000;
  controls.update(); render();
  requestAnimationFrame(frame);
}

resize();
loadSkeleton().then(() => {
  sel.value = state.d; apply();
  const r = REGIONS.whole; controls.target.set(...r[0]); camera.position.set(...r[0]).add(new THREE.Vector3(...VIEWS.front).normalize().multiplyScalar(r[1] * tallK('whole')));
  if (QS.get('region') && REGIONS[QS.get('region')]) { goRegion(QS.get('region')); anim.t0 = -1e9; }
  $('#loading').remove(); requestAnimationFrame(frame);
  window.__dz = { state, apply, setDisease, flyTo, goRegion, siteAt, SK, camera, controls, itemCenter, VIEWS };
  window.__ready = true;
}).catch((e) => { console.error(e); $('#loading').textContent = 'Could not load the skeleton.'; });

mountChat({
  extraContext: () => `Bone and Joint Diseases page. Showing ${dis().name}, stage ${stageIdx() + 1} of ${dis().stages.length} (${dis().stages[stageIdx()].name}): ${dis().stages[stageIdx()].say}`,
  suggestions: () => [`How do I explain ${dis().name.replace(/[:(].*$/, '').trim().toLowerCase()} to a patient?`, 'How is this different from osteoarthritis?', 'Which joints does it usually affect?'],
});
