import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { STRUCTURES, CFG, LIMB, CARTILAGE_OF } from './limbs.js';
import { makeMaterials } from './materials.js';
import { InjuryManager, injuryTypesFor, injuryKind, typeInfo, T, sevOf, sevWord, hasSeverity, isTreatment, FIXING, INSIDE_TX } from './injuries.js';
import { planFor, healState, COMPLICATIONS, compsFor, STOPS, weekLabel, SOURCES } from './healing.js';
import './style.css';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

import { APP_VERSION } from './version.js';
import { snapshot, injuryList, encode, decode, listCases, saveCase, deleteCase, renameCase } from './cases.js';
import { COMMON } from './catalog.js';
import { initEmbed, changed as embedChanged, post as embedPost, FRAMED } from './embed.js';
import { otaCode, OTA_CREDIT } from './ota.js';
import { jointCode, GRADE_NOTE } from './joint-codes.js';
import { qrSvg, initBigText } from './qr.js';
import { planFor as rxPlanFor, journeyHTML, exercisesOf, exerciseHTML, redFlags, stagesFor, RX_NOTE, EXERCISES } from './recovery.js';
const EX_NAME = (id) => EXERCISES[id]?.name || id;
// every structure gets a short name for sentences ("the biceps femoris is …"); muscles, vessels and skin only have a full name
for (const s of Object.values(STRUCTURES)) if (!s.short && s.name) s.short = s.name.replace(/^([A-Z])(?![A-Z])/, (c) => c.toLowerCase());
import { mountSearch, mountNav } from './search.js';
import { createModesty, modestyButton, REGIONS as PRIVATE } from './modesty.js';
import { flattenPrivate } from './private-off.js';
import { tapStart, isTap, fingerPick, lockPageZoom } from './touch.js';
import { mountChat } from './chat.js';
import { createPose } from './pose.js';
import { RIGS } from './pose-rigs.js';
import { mountMovePanel } from './move-panel.js';
import { mountExercisePlayer } from './exercise-player.js';
import { ANIMS } from './exercise-anims.js';
import { XRAY, XRAY_DENSITY, XSOFT, SOFT_KINDS, patchXray, setXrayState, extraDensity } from './xray.js';
import { mountXrayOverlay } from './xray-overlay.js';
import { mountPainOverlay } from './pain-overlay.js';
import { BONE_LOSS, patchBoneHealth, mountBoneHealth, WEDGES, makeCollapse, SPINE_ORDER, wedgeAmount, stageOf, tScoreOf } from './bone-health.js';
lockPageZoom();
export { APP_VERSION };
const $ = (s) => document.querySelector(s);
// ?patient=1: view-only page for patients (no editing of injuries); ?embed=1: inside a doctor's website (iframe)
const QS = new URLSearchParams(location.search);
const PATIENT = QS.get('patient') === '1', EMBED = QS.get('embed') === '1' || window.self !== window.top;
document.documentElement.classList.toggle('patient', PATIENT);
document.documentElement.classList.toggle('embed', EMBED);

// ---------- renderer / scene ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true; // "Show": cut everything to one joint

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);

// Private parts (the leg's skin reaches the groin, the spine page's skin the top of the genitals):
// blurred unless a clinician shows them; a patient link shows them only if the clinician chose so when sharing.
const modesty = createModesty(renderer, {
  region: PRIVATE[LIMB] || null,
  active: () => !!meshes.skin?.visible,
  occluders: () => Object.values(meshes).filter((m) => m.visible && !m.material.transparent),
});
const HOME_TARGET = new THREE.Vector3(...CFG.home.target);
const HOME_DIST = CFG.home.dist;
const HOME_DIR = new THREE.Vector3(...CFG.home.dir);
// fade the cut end of the model (the waist for the leg, below the elbow for the hand)
const [FADE_Y0, FADE_Y1, FADE_DIR] = CFG.fade;
function fadeY(y) { return FADE_DIR > 0 ? 1 - THREE.MathUtils.smoothstep(y, FADE_Y0, FADE_Y1) : 1 - THREE.MathUtils.smoothstep(-y, -FADE_Y0, -FADE_Y1); }
// regions cut on more than one side give their own fade function of the point
const fadeP = CFG.fadeFn || ((x, y) => fadeY(y));
// Regions: where the camera looks, from which side, and how far away.
const REGIONS = CFG.regions;
function goRegion(name) {
  const r = REGIONS[name]; if (!r) return;
  zoomStack.length = 0;
  select(null);
  flyTo(new THREE.Vector3(...r.target), new THREE.Vector3(...r.dir), r.dist, 800);
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('on'));
  const sel = $('#region'); if (sel) sel.value = name;
}

// soft studio lighting: warm key, cool fill, rim from behind, all moving with the camera
const rig = new THREE.Group(); camera.add(rig); scene.add(camera);
const key = new THREE.DirectionalLight(0xfff1e0, 2.0); key.position.set(-12, 14, 10); rig.add(key); rig.add(key.target);
const fill = new THREE.DirectionalLight(0xdbe8ff, 0.45); fill.position.set(14, 2, 8); rig.add(fill); rig.add(fill.target);
const rim = new THREE.DirectionalLight(0xcfe0ff, 1.6); rim.position.set(4, 10, -16); rig.add(rim); rig.add(rim.target);
for (const l of [key, fill, rim]) l.target.position.set(0, 0, -HOME_DIST);
scene.add(new THREE.HemisphereLight(0x9fb4cc, 0x2a2018, 0.2));

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = CFG.minDistance || 6; controls.maxDistance = 280;
controls.screenSpacePanning = true;
controls.zoomToCursor = true;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

// ---------- state ----------
const meshes = {}; // id -> mesh
const state = { hidden: new Set(), vessels: true, peel: 2, xray: false, radio: false, soft: true, selected: null, isolate: false, labels: false, spread: 0, mode: 'explore', step: 1, injTarget: null, injType: null, joint: null, tissues: null };
let injuries = null;
let painOverlay = null; // the patient's pain marks (pain-overlay.js)

// ---------- Move panel (hand and head pages): bend the wrist and fingers, or the head, neck and jaw (pose.js) ----------
let pose = null, movePanel = null;
function ensurePose() {
  if (pose) return pose;
  pose = createPose(meshes, RIGS[LIMB]);
  pose.patchShaders();
  applySpread();
  pose.onChange = () => { $('#move')?.classList.toggle('on', pose.posed || !!movePanel?.isOpen()); followPrivate(); };
  return pose;
}
// the private region follows the pelvis when the leg page's body lies down (exercise player): a box around the moved region
function followPrivate() {
  return; // no blur any more (private parts are left out of the model)
  const base = PRIVATE[LIMB]; if (LIMB !== 'leg' || !base || !pose) return; // eslint-disable-line no-unreachable
  const m = pose.rig.segs[0].local, c = new THREE.Vector3(...base.c).applyMatrix4(m), lo = c.clone(), hi = c.clone(), q = new THREE.Vector3();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { q.set(base.c[0] + sx * base.r[0], base.c[1] + sy * base.r[1], base.c[2] + sz * base.r[2]).applyMatrix4(m); lo.min(q); hi.max(q); }
  modesty.setRegion({ c: c.toArray(), r: hi.sub(lo).multiplyScalar(0.5).toArray() });
}
function wirePose() {
  if (!RIGS[LIMB]) return;
  movePanel = mountMovePanel({ limb: LIMB, getPose: ensurePose, onOpen: () => { closePopovers(); closeDialog(); }, toast });
  // injuries are drawn on the model at rest: their tags, newly tapped spots and implants follow the moved model
  const tagLocal = injuries._tagLocal.bind(injuries);
  injuries.tagPoint = (inj) => (pose ? pose.toWorld(meshes[inj.id], tagLocal(inj)) : meshes[inj.id].localToWorld(tagLocal(inj)));
  const anchorFor = injuries.anchorFor.bind(injuries);
  injuries.anchorFor = (id, point) => {
    const a = anchorFor(id, point), m = meshes[id];
    if (!pose || !pose.posed || !pose.isSoft(m)) return a;
    const r = pose.toRest(m, m.worldToLocal(point.clone()));
    return { ...a, p: r.p.toArray(), n: r.n.toArray() };
  };
  const sync = injuries.syncExtras.bind(injuries);
  injuries.syncExtras = () => { sync(); if (pose) for (const c of injuries.extraGroup.children) { const o = meshes[c.userData.owner]; if (o && !pose.isSoft(o)) c.quaternion.copy(o.quaternion); } };
}

// ---------- side: right or left leg ----------
// A left leg is the mirror image of a right one. The model stays a right leg in its own coordinates (so injuries,
// views, regions and share codes work unchanged) and only the picture is mirrored: the projection gets a flip in x,
// triangle winding is swapped to match, and horizontal drags are reversed so the leg still follows the finger.
state.side = 'right';
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);
const _baseUPM = camera.updateProjectionMatrix.bind(camera);
camera.updateProjectionMatrix = () => {
  _baseUPM();
  if (state.side === 'left') { camera.projectionMatrix.premultiply(MIRROR); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
};
{
  const st = renderer.state, base = st.setMaterial.bind(st);
  st.setMaterial = (material, frontFaceCW) => base(material, state.side === 'left' ? !frontFaceCW : frontFaceCW);
  const rot = controls._rotateLeft.bind(controls), pan = controls._panLeft.bind(controls);
  controls._rotateLeft = (a) => rot(state.side === 'left' ? -a : a);
  controls._panLeft = (d, m) => pan(state.side === 'left' ? -d : d, m);
}
const SIDE_TEXT = {}; // original structure text, so "right" can be swapped for "left"
function sideWords(t) { return state.side === 'left' ? t.replace(/\bright\b/g, 'left').replace(/\bRight\b/g, 'Left') : t; }
function setSide(side) {
  side = side === 'left' && CFG.sides !== false ? 'left' : 'right';
  state.side = side;
  camera.updateProjectionMatrix();
  for (const [id, s] of Object.entries(STRUCTURES)) {
    const o = (SIDE_TEXT[id] ||= { name: s.name, what: s.what, short: s.short });
    s.name = sideWords(o.name); s.what = sideWords(o.what); if (o.short) s.short = sideWords(o.short);
  }
  document.querySelectorAll('#inj-picker option[value]').forEach((op) => { if (op.value && STRUCTURES[op.value]) op.textContent = STRUCTURES[op.value].name; });
  document.querySelectorAll('[data-side]').forEach((b) => { const on = b.dataset.side === side; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  // the cube's +X face shows whichever view looks from +X (leg: inside; hand: thumb side); mirrored for the left side
  const fi = document.querySelector('#cube .f-in'), fo = document.querySelector('#cube .f-out');
  const px = Object.keys(CFG.views).find((k) => CFG.views[k][0] > 0.5), mx = Object.keys(CFG.views).find((k) => CFG.views[k][0] < -0.5);
  const cubeLabel = (k) => (CFG.cubeLabels && CFG.cubeLabels[k]) || k[0].toUpperCase() + k.slice(1);
  if (fi && fo) { const L = side === 'left'; const a = L ? mx : px, b = L ? px : mx; fi.dataset.face = a; fi.firstElementChild.textContent = cubeLabel(a); fo.dataset.face = b; fo.firstElementChild.textContent = cubeLabel(b); }
  for (const k of ['front', 'back']) { const el = document.querySelector(`#cube [data-face=${k}] span`); if (el) el.textContent = cubeLabel(k); }
  document.title = CFG.sides === false ? CFG.title : `${CFG.title} · ${side === 'left' ? 'Left' : 'Right'} ${CFG.part}`;
  if (state.selected && typeof select === 'function') select(state.selected);
  if (injuries && typeof renderInjuryList === 'function') renderInjuryList();
}

// ---------- load anatomy ----------
async function loadAnatomy() {
  const base = import.meta.env.BASE_URL;
  const [manifest, data] = await Promise.all([
    fetch(`${base}${CFG.dataDir}/manifest.json`).then((r) => r.json()),
    fetch(`${base}${CFG.dataDir}/anatomy.dat`).then((r) => r.arrayBuffer()),
  ]);
  let bin = data; const u8 = new Uint8Array(data, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) bin = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const mats = makeMaterials();
  const v2 = manifest.version >= 2;
  // byte-planar stream -> typed array (see the writer in scripts/build-anatomy.mjs)
  const unplanar = (off, n, T) => { const w = T.BYTES_PER_ELEMENT, src = new Uint8Array(bin, off, n * w), out = new T(n), dst = new Uint8Array(out.buffer); for (let b = 0; b < w; b++) { const base = b * n; for (let i = 0; i < n; i++) dst[i * w + b] = src[base + i]; } return out; };
  for (const m of manifest.meshes) {
    const info = STRUCTURES[m.id];
    if (!info) continue;
    const n = m.count;
    let q;
    if (v2) { q = unplanar(m.pos, n * 3, Uint16Array); for (let i = 3; i < q.length; i++) q[i] += q[i - 3]; }
    else q = new Uint16Array(bin, m.pos, n * 3);
    const qn = new Int8Array(bin, m.nrm, n * 3);
    const ao = new Uint8Array(bin, m.ao, n);
    const tint = m.tint !== undefined ? new Uint8Array(bin, m.tint, n) : null;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) {
        pos[i * 3 + a] = m.min[a] + (q[i * 3 + a] / 65535) * (m.max[a] - m.min[a]);
        nrm[i * 3 + a] = qn[i * 3 + a] / 127;
      }
      // fade the cut at the top (waist), where the leg model ends
      const fade = fadeP(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      const o = (ao[i] / 255) * (0.15 + 0.85 * fade);
      if (tint) { const k = tint[i] / 255; col[i * 4] = o * (0.58 + 0.36 * k); col[i * 4 + 1] = o * (0.13 + 0.77 * k); col[i * 4 + 2] = o * (0.11 + 0.75 * k); }
      else { col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = o; } col[i * 4 + 3] = THREE.MathUtils.smoothstep(fade, 0, 0.45);
    }
    if (m.id === 'skin' && PRIVATE[LIMB]) flattenPrivate(pos, { region: PRIVATE[LIMB], unit: 100, N: nrm, ...(LIMB === 'spine' ? { floorZ: 0.06, liftTo: 0.85 } : {}) }); // no private parts (Suri, Dec 9)
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    if (m.uv !== undefined) {
      let uv;
      if (v2) { const uq = unplanar(m.uv, n * 2, Uint16Array); uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) { const a = i & 1; uv[i] = m.uvMin[a] + (uq[i] / 65535) * (m.uvMax[a] - m.uvMin[a]); } }
      else uv = new Float32Array(bin, m.uv, n * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    let idx;
    if (v2) { const zz = unplanar(m.idx, m.icount, Uint32Array); idx = m.idx16 ? new Uint16Array(m.icount) : new Uint32Array(m.icount); let p = 0; for (let k = 0; k < m.icount; k++) { const z = zz[k]; p += (z >>> 1) ^ -(z & 1); idx[k] = p; } }
    else idx = m.idx16 ? new Uint16Array(bin, m.idx, m.icount) : new Uint32Array(bin, m.idx, m.icount);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    g.computeBoundsTree();
    const mat = mats[info.kind]();
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = m.id;
    mesh.userData = { id: m.id, info, baseOpacity: 1 };
    mesh.renderOrder = info.layer <= 1 ? 2 : 0;
    meshes[m.id] = mesh;
    scene.add(mesh);
  }
}

// ---------- visibility: layers + see-through ----------
const VESSEL_KINDS = new Set(['artery', 'vein', 'nerve']);
function setVessels(on) { state.vessels = on; applyVisibility(); }
function applyVisibility() {
  for (const mesh of Object.values(meshes)) {
    const { layer } = mesh.userData.info;
    const id = mesh.userData.id;
    const focus = state.mode === 'explore' && state.selected && state.glass !== false;
    const spreadHide = state.spread > 0.02 && !SPREAD[id];
    const shown = state.tissues ? state.tissues.has(tissueOf(id)) : layer >= state.peel && (state.vessels || !VESSEL_KINDS.has(mesh.userData.info.kind));
    // X-ray view: everything a film shows (not vessels or nerves); the Layers slider is set aside
    const shownR = state.tissues ? shown : !VESSEL_KINDS.has(mesh.userData.info.kind);
    mesh.visible = (state.radio ? shownR : shown) && !spreadHide && !state.hidden.has(id) && inJointBox(mesh) && !(state.isolate && focus && id !== focus);
    // exercise player: the worked structures are always shown (under see-through skin, or with the inside)
    if (state.exView?.targets.has(id)) mesh.visible = !state.hidden.has(id);
    let faded = state.xray && (layer === 4 || layer === 3 || layer <= 1 || mesh.userData.info.kind === 'tendon');
    // glass focus: everything except the selected structure turns to glass
    if (focus && id !== focus && !state.isolate) faded = true;
    if (focus && id === focus) faded = false;
    // exercise player, "See inside": what is not worked on (and is not bone) turns to glass
    if (state.exView?.inside) faded = !state.exView.targets.has(id) && mesh.userData.info.kind !== 'bone';
    const m = mesh.material;
    if (faded) {
      m.alphaHash = false; m.transparent = true; m.depthWrite = false;
      m.opacity = focus && id !== focus ? (layer <= 1 ? 0.07 : 0.14) : layer === 4 ? 0.16 : layer === 3 ? 0.2 : mesh.userData.info.kind === 'tendon' ? 0.22 : 0.12;
    } else {
      const op = mesh.userData.info.opacity ?? 1;
      if (op < 1) { m.alphaHash = false; m.transparent = true; m.depthWrite = false; m.opacity = op; }
      else { m.alphaHash = true; m.transparent = false; m.depthWrite = true; m.opacity = 1; }
    }
    if (state.exView && !state.exView.inside && id === 'skin') { m.alphaHash = false; m.transparent = true; m.depthWrite = false; m.opacity = 0.22; }
    if (mesh.userData.side0 === undefined) mesh.userData.side0 = m.side;
    if (state.radio) { m.alphaHash = false; m.transparent = true; m.depthWrite = false; m.opacity = 1; faded = false; }
    m.blending = state.radio ? THREE.AdditiveBlending : THREE.NormalBlending;
    m.depthTest = !state.radio;
    m.side = state.radio ? THREE.DoubleSide : mesh.userData.side0;
    mesh.userData.faded = faded;
    m.clippingPlanes = jointPlanes; m.clipShadows = false;
    m.needsUpdate = true;
    updateCap(mesh, faded || state.radio);
  }
  renderShowChip();
  renderTissueChips();
  $('#xray').setAttribute('aria-pressed', String(state.xray));
  XRAY.value = state.radio ? 1 : 0;
  renderer.setClearColor(0x000000, state.radio ? 1 : 0);
  document.documentElement.classList.toggle('xray-view', state.radio);
  for (const b of document.querySelectorAll('.radio-btn')) b.setAttribute('aria-pressed', String(state.radio));
  XSOFT.value = state.radio && state.soft ? 1 : 0;
  document.documentElement.classList.toggle('xray-soft', !!XSOFT.value);
  for (const b of document.querySelectorAll('.xsoft-btn')) b.setAttribute('aria-pressed', String(state.soft));
  injuries?.setSeeThrough(state.xray);
}
function setRadio(on) { state.radio = !!on; applyVisibility(); }
function setSoft(on) { state.soft = !!on; applyVisibility(); }
// X-ray view, "Tendons & ligaments" on: the injured soft parts (torn ligament, tendon, meniscus, labrum, disc, muscle) glow red.
// Breaks in bone already show on the film, and treatments are not injuries, so neither is marked.
const NO_MARK = new Set(['bone', 'skin', 'artery', 'vein', 'nerve']);
let softKey = '';
function markInjuredSoft() {
  const hurt = new Set();
  if (XSOFT.value && injuries) for (const inj of injuries.list) if (!isTreatment(inj.type) && meshes[inj.id] && !NO_MARK.has(meshes[inj.id].userData.info.kind)) hurt.add(inj.id);
  const key = [...hurt].sort().join(',');
  if (key === softKey) return;
  softKey = key;
  for (const [id, mesh] of Object.entries(meshes)) { const u = mesh.material?.userData?.xray; if (u) u.uXHi.value = hurt.has(id) ? 1 : 0; }
}

// ---------- "Show": one joint only, and only the chosen kinds of tissue ----------
// A joint is a box around its cartilage, ligaments and discs (CFG.joints[k].core, padded). Everything is cut to that box with
// clipping planes; the cut faces are drawn flat (a back-face "cap" child mesh) so a cut bone reads as a cross-section.
const JOINTS = CFG.joints || {};
const TISSUES = [
  ['bone', 'Bones', ['bone']],
  ['cartilage', 'Cartilage, menisci and labrum', ['cartilage', 'meniscus', 'labrum']],
  ['ligament', 'Ligaments and joint capsule', ['ligament', 'capsule']],
  ['fascia', 'Fascia (IT band, plantar fascia)', ['fascia']],
  ['tendon', 'Tendons', ['tendon']],
  ['disc', 'Discs', ['spinaldisc', 'jawdisc']],
  ['muscle', 'Muscles', ['muscle']],
  ['nerve', 'Nerves', ['nerve']],
  ['vessel', 'Blood vessels', ['artery', 'vein']],
  ['organ', 'Brain and eyes', ['brain', 'eye']],
  ['skin', 'Skin', ['skin']],
];
const TISSUE_OF_KIND = Object.fromEntries(TISSUES.flatMap(([k, , kinds]) => kinds.map((kd) => [kd, k])));
const tissueOf = (id) => TISSUE_OF_KIND[STRUCTURES[id].kind] || 'muscle';
const PRESETS = [['Bones only', ['bone']], ['Bones and ligaments', ['bone', 'ligament']], ['Bones, cartilage and ligaments', ['bone', 'cartilage', 'ligament', 'disc']],
  ['Bones and tendons', ['bone', 'tendon']], ['Bones and muscles', ['bone', 'muscle', 'tendon']], ['Bones, nerves and vessels', ['bone', 'nerve', 'vessel']]];
// v0.53: the Display panel's tissue filter (on/off chips) replaces the Layers slider and the Vessels and nerves button.
// Chips go from the outside in. Untouched, the page shows its start view (no skin or muscle); the first tap makes it a chosen set.
const CHIP_ORDER = ['skin', 'muscle', 'fascia', 'tendon', 'ligament', 'cartilage', 'disc', 'bone', 'nerve', 'vessel', 'organ'];
const CHIP_NAME = { skin: 'Skin', muscle: 'Muscles', fascia: 'Fascia', tendon: 'Tendons', ligament: 'Ligaments', cartilage: 'Cartilage', disc: 'Discs', bone: 'Bones', nerve: 'Nerves', vessel: 'Blood vessels', organ: 'Brain and eyes' };
const CHIP_TIP = { cartilage: 'Cartilage, menisci and labrum', ligament: 'Ligaments and joint capsule', fascia: 'Fascia (IT band, plantar fascia)' };
// what the start view (or an old link's Layers setting) shows, as a set of tissues
function effectiveTissues() {
  if (state.tissues) return state.tissues;
  const on = new Set();
  for (const id of Object.keys(meshes)) {
    const info = STRUCTURES[id];
    if (info.layer >= state.peel && (state.vessels || !VESSEL_KINDS.has(info.kind))) on.add(tissueOf(id));
  }
  return on;
}
const sameSet = (a, b) => a.size === b.size && [...a].every((k) => b.has(k));
function quickPicks() {
  const present = PRESENT_TISSUES().map(([k]) => k);
  const keep = ['Bones only', 'Bones and ligaments', 'Bones and muscles', 'Bones, nerves and vessels'];
  return [['Everything', null, 0], ['Start view', null, 2], ...PRESETS.filter(([n, l]) => keep.includes(n) && (l.length === 1 || l.some((k) => k !== 'bone' && present.includes(k))))
    .map(([n, l]) => [n, l.filter((k) => present.includes(k))])];
}
function applyQuick(i) {
  const [, list, peel] = quickPicks()[i];
  if (list) setTissues(list);
  else { state.peel = peel; state.vessels = true; setTissues(null); }
  if (state.selected && meshes[state.selected] && !meshes[state.selected].visible) select(null);
}
function toggleTissue(k) {
  const next = new Set(effectiveTissues());
  if (next.has(k)) next.delete(k); else next.add(k);
  setTissues([...next]);
  if (state.selected && meshes[state.selected] && !meshes[state.selected].visible) select(null);
}
let chipsBuilt = false;
function renderTissueChips() {
  const box = $('#tissue-chips'), quick = $('#tissue-quick');
  if (!box) return;
  const present = new Set(PRESENT_TISSUES().map(([k]) => k));
  if (!chipsBuilt && present.size) {
    chipsBuilt = true;
    box.innerHTML = CHIP_ORDER.filter((k) => present.has(k)).map((k) =>
      `<button class="tchip" data-tissue="${k}" aria-pressed="false"${CHIP_TIP[k] ? ` title="${CHIP_TIP[k]}"` : ''}><span class="tick" aria-hidden="true"></span>${CHIP_NAME[k]}</button>`).join('');
    box.querySelectorAll('[data-tissue]').forEach((b) => b.addEventListener('click', () => toggleTissue(b.dataset.tissue)));
    quick.innerHTML = '<span class="q-label">Quick:</span>' + quickPicks().map(([n], i) => `<button class="qchip" data-quick="${i}">${n}</button>`).join('');
    quick.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => applyQuick(Number(b.dataset.quick))));
  }
  const on = effectiveTissues();
  box.querySelectorAll('[data-tissue]').forEach((b) => b.setAttribute('aria-pressed', String(on.has(b.dataset.tissue))));
  const picks = quickPicks();
  quick.querySelectorAll('[data-quick]').forEach((b) => {
    const [, list, peel] = picks[Number(b.dataset.quick)];
    const cur = list ? !!state.tissues && sameSet(state.tissues, new Set(list)) : !state.tissues && state.peel === peel && state.vessels;
    b.classList.toggle('on', cur);
  });
}
let jointBox = null, jointPlanes = null;
const _bb = new THREE.Box3();
function boxOfJoint(k) {
  const j = JOINTS[k]; if (!j) return null;
  const b = new THREE.Box3();
  for (const id of j.core) if (meshes[id]) { const g = meshes[id].geometry; if (!g.boundingBox) g.computeBoundingBox(); b.union(g.boundingBox); }
  if (b.isEmpty()) return null;
  const c = b.getCenter(new THREE.Vector3()); b.expandByScalar(j.pad ?? 3);
  // half: cut through the middle of the joint, like a scan slice (for example '-x' removes the outer half of the right jaw joint)
  if (j.half) { const ax = j.half[1]; if (j.half[0] === '-') b.min[ax] = c[ax]; else b.max[ax] = c[ax]; }
  return b;
}
function inJointBox(mesh) {
  if (!jointBox) return true;
  const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  return _bb.copy(g.boundingBox).translate(mesh.position).intersectsBox(jointBox);
}
const inJoint = (p) => !jointBox || jointBox.containsPoint(p);
function setJoint(k, { fly = true } = {}) {
  state.joint = JOINTS[k] ? k : null;
  jointBox = state.joint ? boxOfJoint(state.joint) : null;
  if (!jointBox) state.joint = null;
  const b = jointBox;
  jointPlanes = b ? [new THREE.Plane(new THREE.Vector3(1, 0, 0), -b.min.x), new THREE.Plane(new THREE.Vector3(-1, 0, 0), b.max.x),
    new THREE.Plane(new THREE.Vector3(0, 1, 0), -b.min.y), new THREE.Plane(new THREE.Vector3(0, -1, 0), b.max.y),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -b.min.z), new THREE.Plane(new THREE.Vector3(0, 0, -1), b.max.z)] : null;
  if (state.selected && meshes[state.selected] && !inJointBox(meshes[state.selected])) select(null);
  applyVisibility();
  if (fly && b) {
    const j = JOINTS[state.joint], r = REGIONS[j.region] || {};
    const size = b.getSize(new THREE.Vector3()).length();
    zoomStack.length = 0;
    flyTo(b.getCenter(new THREE.Vector3()), new THREE.Vector3(...(j.dir || r.dir || CFG.home.dir)), Math.max(size * 1.9, CFG.minDistance || 6), 800);
  }
}
// flat cut faces: a back-face copy of the mesh, only drawn where the cut opens the inside of a surface
function updateCap(mesh, faded) {
  let cap = mesh.userData.cap;
  if (!jointPlanes) { if (cap) cap.visible = false; return; }
  if (!cap) {
    const c = mesh.material.color.clone().multiplyScalar(0.72);
    cap = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide }));
    cap.raycast = () => {}; mesh.userData.cap = cap; mesh.add(cap);
  }
  cap.material.clippingPlanes = jointPlanes; cap.material.needsUpdate = true;
  cap.visible = !faded;
}
function setTissues(list) {
  state.tissues = list && list.length ? new Set(list) : null;
  if (state.selected && meshes[state.selected] && state.tissues && !state.tissues.has(tissueOf(state.selected))) select(null);
  applyVisibility();
}
// a structure chosen from the list or a label must not stay hidden by the filter
function revealFor(id) {
  if (state.tissues && !state.tissues.has(tissueOf(id))) state.tissues.add(tissueOf(id));
  // soft tissue: bring its layer back (muscle, skin) and the vessels and nerves when one of them is injured
  const info = STRUCTURES[id];
  if (info && !state.tissues && info.layer < state.peel) { state.peel = info.layer; applyVisibility(); }
  if (info && VESSEL_KINDS.has(info.kind) && !state.vessels) setVessels(true);
  if (jointBox && meshes[id] && !inJointBox(meshes[id])) setJoint(null, { fly: false });
}
const PRESENT_TISSUES = () => TISSUES.filter(([k]) => Object.keys(meshes).some((id) => tissueOf(id) === k));
function renderShowChip() {
  let chip = $('#show-chip');
  if (!state.joint && !state.tissues) { if (chip) chip.hidden = true; return; }
  if (!chip) {
    chip = document.createElement('div'); chip.id = 'show-chip'; chip.className = 'show-chip';
    chip.innerHTML = '<span class="txt"></span><button class="chg">Change</button><button class="clr" aria-label="Show everything">Show all</button>';
    document.body.appendChild(chip);
    chip.querySelector('.chg').addEventListener('click', (e) => { if (state.joint) openShow(); else { e.stopPropagation(); $('#display').click(); } });
    chip.querySelector('.clr').addEventListener('click', () => { state.peel = 2; state.vessels = true; setTissues(null); setJoint(null, { fly: false }); resetView(); });
  }
  chip.hidden = false;
  const parts = [];
  if (state.joint) parts.push(JOINTS[state.joint].label);
  if (state.tissues) { const names = CHIP_ORDER.filter((k) => state.tissues.has(k)).map((k) => CHIP_NAME[k]); parts.push(names.length ? names.join(', ') : 'Nothing chosen'); }
  chip.querySelector('.txt').textContent = parts.join(' · ');
}
function openShow() {
  openDialog('One joint', `
    <h3>Joint</h3>
    <div class="show-joints">
      <label><input type="radio" name="show-joint" value=""${!state.joint ? ' checked' : ''}> Whole ${esc(CFG.part)}</label>
      ${Object.entries(JOINTS).map(([k, j]) => `<label><input type="radio" name="show-joint" value="${k}"${state.joint === k ? ' checked' : ''}> ${esc(j.label)} only</label>`).join('')}
    </div>
    <p class="note">Pick which tissues show with the on/off buttons under Display.</p>
    <div class="row"><button id="show-all">Show everything</button><button id="show-done" class="primary">Done</button></div>`);
  const body = $('#dlg-body');
  body.querySelectorAll('[name=show-joint]').forEach((r) => r.addEventListener('change', () => { if (r.checked) { setJoint(r.value || null); if (!r.value) resetView(); } }));
  $('#show-all').addEventListener('click', () => { state.peel = 0; state.vessels = true; setTissues(null); setJoint(null, { fly: false }); closeDialog(); resetView(); });
  $('#show-done').addEventListener('click', () => closeDialog());
}

// ---------- camera animation ----------
let anim = null;
function flyTo(target, dir, dist, ms = 650) {
  const fromPos = camera.position.clone(), fromTarget = controls.target.clone();
  const toTarget = target.clone();
  const toPos = toTarget.clone().add(dir.clone().normalize().multiplyScalar(dist));
  anim = { t0: performance.now(), ms, fromPos, fromTarget, toPos, toTarget };
}
function stepAnim(now) {
  if (!anim) return;
  let t = Math.min(1, Math.max(0, (now - anim.t0) / anim.ms));
  t = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  // interpolate around the target so the camera arcs rather than cutting through the model
  const target = anim.fromTarget.clone().lerp(anim.toTarget, t);
  const a = anim.fromPos.clone().sub(anim.fromTarget), b = anim.toPos.clone().sub(anim.toTarget);
  const la = a.length(), lb = b.length();
  const qa = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), a.clone().normalize());
  const qb = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().normalize());
  const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(qa.slerp(qb, t));
  camera.position.copy(target).add(dir.multiplyScalar(THREE.MathUtils.lerp(la, lb, t)));
  controls.target.copy(target);
  if (t >= 1) anim = null;
}

const VIEWS = Object.fromEntries(Object.entries(CFG.views).map(([k, v]) => [k, new THREE.Vector3(...v)]));
function setView(name) {
  const dist = camera.position.distanceTo(controls.target);
  flyTo(state.selected ? focusCenter(state.selected) : controls.target.clone(), VIEWS[name], dist);
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === name));
}
function resetView() { goRegion(CFG.home.region); }

function focusCenter(id) {
  const g = meshes[id].geometry; const s = g.boundingSphere.clone();
  // long bones and muscles: focus on the end nearest to where the camera is looking
  if (s.radius > 7) {
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox; const ty = controls.target.y;
    const margin = Math.min(6, (b.max.y - b.min.y) / 2);
    const y = THREE.MathUtils.clamp(ty, b.min.y + margin, b.max.y - margin);
    const res = g.boundsTree.closestPointToPoint(new THREE.Vector3(s.center.x, y, s.center.z));
    s.center.set(s.center.x, y, s.center.z).lerp(res.point, 0.5);
  }
  // a bone moved by the Move panel: its rest-model centre, where the bone is now
  if (pose && pose.posed && !pose.isSoft(meshes[id])) return meshes[id].localToWorld(s.center);
  return s.center;
}
function focusRadius(id) {
  const r = meshes[id].geometry.boundingSphere.radius;
  return Math.min(r, 5.5);
}
function zoomStructure(factor) {
  if (!state.selected) return;
  const c = focusCenter(state.selected);
  const dir = camera.position.clone().sub(controls.target).normalize();
  const cur = camera.position.distanceTo(controls.target);
  const base = focusRadius(state.selected) * 5 + 9;
  const dist = factor === 0 ? base : THREE.MathUtils.clamp(cur * factor, controls.minDistance, controls.maxDistance);
  flyTo(c, dir, dist);
}

// ---------- selection ----------
const HILITE = new THREE.Color(0x3d8bff);
let highlighted = null;
function setHighlight(id) {
  if (highlighted && meshes[highlighted]) meshes[highlighted].material.emissive.set(0x000000);
  highlighted = id;
  if (id && meshes[id]) meshes[id].material.emissive.copy(HILITE).multiplyScalar(0.22);
}
function ensureVisible(id) {
  const info = STRUCTURES[id];
  if (state.tissues && !state.tissues.has(tissueOf(id))) state.tissues.add(tissueOf(id));
  if (info.layer < state.peel) state.peel = info.layer;
  if (VESSEL_KINDS.has(info.kind)) state.vessels = true;
  applyVisibility();
}
function select(id, { glass = true } = {}) {
  setHighlight(id);
  state.selected = id; state.glass = glass;
  const panel = $('#info');
  document.body.classList.toggle('pt-reading', PATIENT && !!id);
  if (!id) { panel.classList.add('hidden'); state.isolate = false; applyVisibility(); frameFreeArea(); return; }
  revealFor(id);
  const info = STRUCTURES[id];
  if (FRAMED) embedPost('select', { structure: id, name: info.name });
  $('#info-group').textContent = info.group;
  $('#info-name').textContent = info.name;
  $('#info-what').textContent = info.what;
  $('#info-injuries').innerHTML = info.injuries.map((t) => `<li>${t}</li>`).join('');
  $('#info-note').hidden = !info.simplified;
  state.isolate = false; $('#isolate').setAttribute('aria-pressed', 'false');
  panel.classList.remove('hidden');
  if (PATIENT && state.mode === 'injury' && innerWidth <= 760) setPatientCard(false);
  frameFreeArea();
  // make sure the structure is visible, and turn everything else to glass
  if (state.tissues && !state.tissues.has(tissueOf(id))) state.tissues.add(tissueOf(id));
  if (info.layer < state.peel) state.peel = info.layer;
  applyVisibility();
}

// ---------- picking (tap vs drag) ----------
const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
let down = null;
canvas.addEventListener('pointerdown', (e) => { if (e.isPrimary) down = tapStart(e); });
canvas.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || !e.isPrimary) return;
  const d = down; down = null;
  pose?.refit();
  if (!isTap(d, e) || drawing()) return; // while drawing a fracture line, a tap off the bone does nothing
  const r = canvas.getBoundingClientRect();
  const aim = (x, y) => ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
  // a fingertip is wider than a ligament or nerve: if the exact point misses, aim at the nearest part around it
  // (not when placing an injury on its exact spot, which snaps to the chosen structure anyway)
  const exactSpot = state.mode === 'injury' && state.step === 3 && !PATIENT;
  const near = exactSpot ? null : fingerPick(e.clientX, e.clientY, d.touch, (x, y) => { aim(x, y); return state.mode === 'injury' && !PATIENT ? injuryHit() : pickHit(); });
  if (near) aim(near.x, near.y); else aim(e.clientX, e.clientY);
  // double-click / double-tap: zoom in to the body part, then closer to the spot (not while placing an injury)
  const now = performance.now();
  const dbl = lastTap.t && now - lastTap.t < 400 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
  lastTap = dbl ? { t: 0 } : { t: now, x: e.clientX, y: e.clientY };
  clearTimeout(pendingTap);
  if (dbl && !(state.mode === 'injury' && state.step === 3 && !PATIENT)) return zoomToTap();
  if (state.mode === 'injury' && !PATIENT) return injuryTap();
  // a single tap selects, but wait a moment in case it is the first half of a double-tap
  const hit = pickHit(), id = hit ? hit.object.userData.id : null;
  pendingTap = setTimeout(() => select(id), 260);
});
let pendingTap = 0;
// in glass focus everything else is faded, so allow picking any visible structure
function pickHit() {
  const pickable = Object.values(meshes).filter((m) => m.visible && (!m.userData.faded || (state.selected && !state.xray)));
  return ray.intersectObjects(pickable, false).filter((h) => fadeAt(h.point) > 0.5 && inJoint(h.point))[0] || null;
}

// ---------- double-tap zoom levels ----------
// Each double-tap saves the current view and flies in: first to the body part, then closer to the tapped spot.
// Zooming out (scroll, pinch or the zoom buttons) past the level steps back one level; the last step returns
// to the view from before the first double-tap. Double-tapping empty space goes straight back.
const zoomStack = []; let zoomLevelDist = 0, zoomQuietUntil = 0, zoomHintShown = false;
function zoomToTap() {
  const hit = pickHit();
  if (!hit) { if (zoomStack.length) zoomHome(); return; }
  const p = hit.point.clone(), id = hit.object.userData.id;
  const dir = camera.position.clone().sub(controls.target).normalize();
  const cur = camera.position.distanceTo(controls.target);
  zoomStack.push({ pos: camera.position.clone(), target: controls.target.clone(), dist: zoomLevelDist, selected: state.selected });
  let dist;
  if (zoomStack.length === 1) {
    dist = Math.min(cur * 0.7, focusRadius(id) * 4 + (CFG.zoomPad || 9));
    if (state.mode === 'explore') select(id, { glass: false }); // show what it is, keep its surroundings solid
  } else dist = Math.max(controls.minDistance + 0.5, cur * 0.5);
  zoomLevelDist = dist;
  flyTo(p, dir, dist, 700);
  if (!zoomHintShown) { zoomHintShown = true; toast('Double-tap a spot to look closer. Zoom out to go back.', 3200); }
}
function zoomBack() {
  const v = zoomStack.pop(); if (!v) return;
  zoomLevelDist = v.dist;
  flyTo(v.target, v.pos.clone().sub(v.target), v.pos.distanceTo(v.target), 650);
  if (!zoomStack.length && state.mode === 'explore') select(null); // back to the normal view
}
function zoomHome() { const first = zoomStack[0]; zoomStack.length = 0; if (first) { zoomStack.push(first); zoomBack(); } }
controls.addEventListener('change', () => {
  if (anim) { zoomQuietUntil = performance.now() + 450; return; }
  if (!zoomStack.length || performance.now() < zoomQuietUntil) return;
  if (camera.position.distanceTo(controls.target) > zoomLevelDist * 1.45) zoomBack();
});
function injuryTap() {
  if (state.step === 3) {
    const mesh = meshes[state.injTarget];
    // a tap on the bone's cartilage counts as a tap on the bone (chondromalacia goes on the cartilage behind the kneecap)
    const cart = (CARTILAGE_OF[state.injTarget] || []).map((c) => meshes[c]).filter((m) => m && m.visible && !m.userData.faded);
    const hit = ray.intersectObjects([mesh, ...cart], false)[0];
    let point;
    if (hit) point = hit.point;
    else { // snap: closest point on the structure to the tap ray
      const c = focusCenter(state.injTarget);
      point = ray.ray.closestPointToPoint(c, new THREE.Vector3());
    }
    const anchor = injuries.anchorFor(state.injTarget, point);
    const before = injuries.list.slice();
    // metal implants sit inside the bone: show the bone see-through so they can be seen
    if (INSIDE_TX.includes(state.injType) && !state.xray) { state.xray = true; applyVisibility(); }
    if (injuries.hideTx) setBefore(false, { quiet: true });
    const added = injuries.add(state.injTarget, state.injType, anchor);
    if (!added) { $('#inj-tap-msg').textContent = 'This structure already has the maximum of 6 injuries.'; return; }
    if (!isTreatment(added.type)) state.focusInj = added;
    injUndo.push(before); injRedo.length = 0; updateInjHist();
    renderInjuryList();
    setStep(2);
    return;
  }
  const hit = injuryHit();
  if (hit) chooseInjTarget(hit.object.userData.id);
}
// the first structure under the ray that can be injured
// a tap on a joint's cartilage picks the bone under it (whose list holds chondromalacia, cartilage damage and arthritis);
// a cartilage shared by several bones (foot, finger joints) picks the nearest of them
function cartBone(h) {
  const owners = (injuries.cartOwner[h.object.userData.id] || []).filter((o) => meshes[o] && meshes[o].visible);
  if (!owners.length) return h;
  let best = owners[0], bd = Infinity;
  if (owners.length > 1) for (const o of owners) { const m = meshes[o]; const d = m.geometry.boundsTree.closestPointToPoint(m.worldToLocal(h.point.clone())).distance; if (d < bd) { bd = d; best = o; } }
  return { ...h, object: meshes[best] };
}
function injuryHit() {
  // tracing a break from the patient X-ray: only a bone can be picked (skin and muscle in front of it are passed through)
  const pickable = Object.values(meshes).filter((m) => m.visible && !m.userData.faded && (state.traceNext ? injuryKind(m.userData.id) === 'bone' : injuryKind(m.userData.id)));
  const hits = ray.intersectObjects(Object.values(meshes).filter((m) => m.visible && !m.userData.faded), false).filter((h) => fadeAt(h.point) > 0.5 && inJoint(h.point));
  return hits.map(cartBone).find((h) => pickable.includes(h.object)) || null;
}

// ---------- undo / redo of injuries (arrows at the top left, only while placing injuries) ----------
const injUndo = [], injRedo = [];
function updateInjHist() {
  const h = $('#hist'); if (!h) return;
  h.hidden = state.mode !== 'injury' || PATIENT;
  $('#h-undo').disabled = !injUndo.length; $('#h-redo').disabled = !injRedo.length;
  placeInjHist();
}
function placeInjHist() { // just below the mode buttons, wherever they wrap to
  const h = $('#hist'), m = document.querySelector('.modes'); if (!h || h.hidden || !m) return;
  h.style.top = `${Math.round(m.getBoundingClientRect().bottom + 8)}px`;
  const r = h.getBoundingClientRect(), root = document.documentElement.style; // the "Showing" chip sits beside the arrows
  root.setProperty('--hist-top', `${Math.round(r.top + (r.height - 40) / 2)}px`); root.setProperty('--hist-right', `${Math.round(r.right + 10)}px`);
}
function recordInj() { if (injuries.hideTx) setBefore(false, { quiet: true }); injUndo.push(injuries.list.slice()); if (injUndo.length > 200) injUndo.shift(); injRedo.length = 0; updateInjHist(); }
function resetInjHist() { injUndo.length = 0; injRedo.length = 0; updateInjHist(); }
function restoreInj(list) { if (state.draw) { state.draw.idx = null; state.draw.strokes = []; } injuries.set(list); state.lastQuick = null; $('#inj-move').hidden = true; renderInjuryList(); updateInjHist(); }
function injUndoStep() { if (!injUndo.length) return; injRedo.push(injuries.list.slice()); restoreInj(injUndo.pop()); }
function injRedoStep() { if (!injRedo.length) return; injUndo.push(injuries.list.slice()); restoreInj(injRedo.pop()); }
function mountInjHist() {
  if (PATIENT || $('#hist')) return;
  const h = document.createElement('div');
  h.id = 'hist'; h.className = 'hist'; h.hidden = true; h.setAttribute('role', 'group'); h.setAttribute('aria-label', 'Undo and redo injuries');
  h.innerHTML = `<button id="h-undo" disabled aria-label="Undo" title="Undo (Ctrl+Z)"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Undo</span></button>`
    + `<button id="h-redo" disabled aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><span>Redo</span><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  document.querySelector('.modes').after(h);
  $('#h-undo').addEventListener('click', injUndoStep);
  $('#h-redo').addEventListener('click', injRedoStep);
  addEventListener('keydown', (e) => {
    if (state.mode !== 'injury' || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); injUndoStep(); }
    else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); injRedoStep(); }
  });
  addEventListener('resize', placeInjHist);
}

// ---------- injury mode ----------
function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  document.body.classList.toggle('mode-injury', mode === 'injury');
  $('#injury').classList.toggle('hidden', mode !== 'injury');
  // vessels and nerves hide in injury mode so ligaments and bones are easy to reach (the button brings them back)
  if (mode === 'injury') { select(null); setVessels(false); setStep(state.injTarget ? 2 : 1); }
  else { setTraceNext(false); setVessels(true); setHighlight(null); frameFreeArea(); }
  updateInjHist();
}
function setStep(n) {
  state.step = n;
  $('#inj-step1').hidden = n !== 1; $('#inj-step2').hidden = n !== 2; $('#inj-step3').hidden = n !== 3;
  document.querySelectorAll('.steps span').forEach((sp) => { const k = Number(sp.dataset.step); sp.classList.toggle('on', k === n); sp.classList.toggle('done', k < n); });
  if (n === 1) { state.injTarget = null; setHighlight(null); $('#inj-picker').value = ''; }
  if (n !== 2) $('#inj-move').hidden = true;
  if (n !== 3 && state.draw) endDraw();
  const dt = $('#inj-draw-tools'); if (dt) dt.hidden = !(n === 3 && state.draw);
  renderInjuryList();
  if (n === 2) collapseTypes(!!(state.focusInj && state.focusInj.id === state.injTarget && injuries.list.includes(state.focusInj)));
  frameFreeArea();
}
function chooseInjTarget(id) {
  revealFor(id);
  $('#inj-move').hidden = true;
  state.injTarget = id; setHighlight(id); ensureVisible(id);
  const info = STRUCTURES[id], kind = injuryKind(id);
  $('#inj-target-group').textContent = info.group;
  $('#inj-target').textContent = info.name;
  { let hdr = false; $('#inj-types').innerHTML = injuryTypesFor(id).map((t) => { const h = t.treatment && !hdr ? (hdr = true, '<div class="inj-types-head">After treatment</div>') : ''; return `${h}<button data-type="${t.type}">${t.label}<small>${t.sub}</small></button>`; }).join(''); }
  $('#inj-types').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    state.injType = Number(b.dataset.type);
    if (state.injType === T.DRAWN) return startDraw(id);
    $('#inj-tap-msg').textContent = `Now tap the exact spot on the ${info.short} where the ${typeInfo(kind, state.injType).label.toLowerCase()} should appear.`;
    setStep(3);
  }));
  setStep(2);
  // "Trace the break" from the patient X-ray: the bone tapped next goes straight to drawing its fracture line
  if (state.traceNext) { setTraceNext(false); if (injuryTypesFor(id).some((t) => t.type === T.DRAWN)) { state.injType = T.DRAWN; startDraw(id); } }
}
function injurySentence(inj) {
  const info = STRUCTURES[inj.id]; const t = typeInfo(injuryKind(inj.id), inj.type);
  // muscles, vessels and skin have no short name: use the full name, lower case unless it starts with an abbreviation
  const short = info.short || info.name.replace(/^([A-Z])(?![A-Z])/, (c) => c.toLowerCase());
  // a break on a bone that also has a plate, nail, screws, cast or replacement is shown lined up: say so
  const fix = ([23, 24, 25, 29, 86, 91, 92, 93, 94].includes(inj.type)) && !injuries.hideTx && injuries.list.find((x) => x.id === inj.id && FIXING.includes(x.type));
  if (fix) { const how = { 61: 'the plate and screws', 62: 'the rod', 63: 'the screws', 64: 'the cast', 67: 'the new joint', 105: 'bone cement', 106: 'pins and a figure-of-eight wire', 107: 'thin pins (K-wires)', 108: 'an external frame' }[fix.type];
    return { title: `${short.replace(/^./, (c) => c.toUpperCase())}: break, now held in line`, text: `A break in the ${short}, now held in line by ${how} while it heals.` }; }
  // a quick pick can carry its own wording for its main structure (a typical fracture pattern, for example)
  const pick = inj.k && COMMON.find((c) => c.key === inj.k && c.id === inj.id && c.type === inj.type && c.say);
  let text = pick ? pick.say : t.say(short, info, sevOf(inj));
  if (/[^su]s$/.test(short)) text = text.replace(new RegExp(`(The ${short}) is `), '$1 are ').replace(/\bits (fibres|soft)/, 'their $1');
  return { title: pick ? pick.label : `${short.replace(/^./, (c) => c.toUpperCase())}: ${(t.card || t.label).replace(/^(?!Grade)./, (c) => c.toLowerCase())}`, text };
}
// A herniated disc on the spine page links to Spine Movement with that disc pushed back toward its nerve root
// (paracentral, a protrusion), so the patient can see which nerve it presses on.
function moreLink(inj) {
  // chondromalacia patella links to Kneecap Movement, with a weak inner thigh muscle (VMO), to show how the kneecap rubs
  if (LIMB === 'leg' && inj.id === 'patella' && inj.type >= 71 && inj.type <= 74) return ` <a class="inj-more" href="knee-move.html#a=45&w=0.6&play=1" target="_blank" rel="noopener">See how a weak thigh muscle makes the kneecap rub ›</a>`;
  if (LIMB !== 'spine' || injuryKind(inj.id) !== 'spinaldisc' || inj.type !== 13 || !/^disc_/.test(inj.id)) return '';
  const d = inj.id.replace('disc_', '');
  return ` <a class="inj-more" href="spine-move.html#h=${d}:3.58:0.55&d=${d}" target="_blank" rel="noopener">See which nerve it presses on ›</a>`;
}
// AO/OTA fracture code beside a break: for clinicians only (the patient view never shows it)
function otaTag(inj) {
  if (PATIENT || !meshes[inj.id]) return '';
  const g = meshes[inj.id].geometry; if (!g.boundingBox) g.computeBoundingBox();
  const o = otaCode(LIMB, inj.id, inj.type, inj.anchor.p, g.boundingBox, inj.k);
  if (!o) return jointTag(inj, g.boundingBox);
  if (!o.ok) return ''; // a code no doctor has checked yet is not shown (one wrong code costs trust in the rest)
  const tip = `${o.code.startsWith('AO') ? '' : 'AO/OTA '}${o.code}: ${o.name}.${o.ok ? '' : ' Numbering follows the compendium; a doctor still needs to check this code.'} Shown to clinicians only. ${OTA_CREDIT}`;
  return ` <span class="ota${o.ok ? '' : ' unchecked'}" title="${esc(tip)}">${o.code.startsWith('AO') ? '' : 'AO/OTA '}${esc(o.code)}${o.ok ? '' : '?'}</span>`;
}
// ICD-10-CM code and grade beside a cartilage or arthritis condition: for clinicians only
function jointTag(inj, box) {
  let o = jointCode(LIMB, inj.id, inj.type, inj.anchor.p, box, inj.k, CFG.sides === false ? null : state.side);
  if (!o) return '';
  if (!o.ok) o = { ...o, code: null }; // unchecked ICD-10 code: hidden until a doctor checks it; the grade still shows
  const label = [o.code && `ICD-10 ${o.code}`, o.grade].filter(Boolean).join(' · ');
  if (!label) return '';
  const tip = `${o.code ? `ICD-10-CM ${o.code}: ${o.name}.${o.ok ? '' : ' A doctor still needs to check this code.'} ` : ''}${o.grade ? `${o.grade}. ` : ''}Shown to clinicians only. ${GRADE_NOTE}`;
  return ` <span class="ota" title="${esc(tip)}">${esc(label)}</span>`;
}
// Cards show the first sentence (about two lines); the rest (treatment, outlook) opens with "More"
function shortCard(text) {
  const m = text.match(/^(.{40,}?[.!?])\s+(?=[A-Z(])/);
  if (!m || text.length - m[0].length < 40) return text;
  return `${m[1]} <details class="inj-rest"><summary>More</summary>${text.slice(m[0].length)}</details>`;
}
// ---------- severity meter (v0.39): every injury card gets a Mild to Severe slider (after-treatment parts excepted) ----------
function sevRow(inj, i) {
  if (!hasSeverity(inj.type)) return '';
  const v = sevOf(inj);
  if (PATIENT) return Number.isFinite(inj.sv) || inj.type === T.DRAWN ? `<span class="sev ro">How bad: <b>${sevWord(v)}</b></span>` : '';
  return `<span class="sev"><span class="sev-end">Mild</span><input type="range" min="0" max="100" step="5" value="${v}" data-sev="${i}" aria-label="How bad is injury ${i + 1}" aria-valuetext="${sevWord(v)}"><span class="sev-end">Severe</span><output>${sevWord(v)}</output></span>`;
}
function wireSeverity() {
  $('#injury').querySelectorAll('[data-sev]').forEach((el) => {
    const i = Number(el.dataset.sev), out = el.parentElement.querySelector('output'); let rec = false, raf = 0;
    el.addEventListener('input', () => {
      if (!rec) { recordInj(); rec = true; } // one undo step per drag
      const v = Number(el.value); out.textContent = sevWord(v); el.setAttribute('aria-valuetext', sevWord(v));
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setSev(i, v));
    });
    el.addEventListener('change', () => {
      rec = false; cancelAnimationFrame(raf); setSev(i, Number(el.value));
      if (injuries.list[i]?.type === T.DRAWN || el.closest('#inj-focus')) { renderInjuryList(); $(`#injury [data-sev="${i}"]`)?.focus(); } // its wording follows the severity
    });
  });
}

// ---------- draw the fracture line (v0.39) ----------
// The clinician drags on the bone to trace the line they see (for example on the X-ray); dragging off the bone still turns the
// view. Each stroke is cleaned up (even spacing, smoothed, laid back on the bone) and shown at once as a clean crack; a second
// stroke adds a branch. The crack's look follows the severity meter: a hairline crack, an open crack, or a displaced break.
const drawing = () => !!(state.draw && state.mode === 'injury' && state.step === 3 && !PATIENT);
function mountDrawTools() {
  if ($('#inj-draw-tools')) return;
  const d = document.createElement('div'); d.id = 'inj-draw-tools'; d.className = 'actions draw-tools'; d.hidden = true;
  d.innerHTML = '<button id="inj-draw-undo" disabled>Undo last line</button><button id="inj-draw-done" class="primary" disabled>Done</button><button id="inj-draw-xray" title="Lay the patient\'s X-ray over the model and trace the break on it">Trace on the patient\'s X-ray…</button>';
  $('#inj-step3').prepend(d);
  $('#inj-draw-xray').addEventListener('click', () => xo?.open());
  $('#inj-draw-undo').addEventListener('click', () => { if (!state.draw?.strokes.length) return; state.draw.strokes.pop(); applyDrawn(); });
  $('#inj-draw-done').addEventListener('click', () => { if (state.draw) state.draw.keep = true; setStep(2); });
}
function startDraw(id) {
  mountDrawTools();
  state.draw = { id, strokes: [], cur: null, idx: null, before: injuries.list.slice(), keep: false, line: null };
  document.body.classList.add('drawing');
  const short = STRUCTURES[id].short || STRUCTURES[id].name;
  $('#inj-tap-msg').innerHTML = xo?.hasPicture()
    ? `<b>Trace the break on the ${esc(short)}.</b> Drag along the line you see on the X-ray; it is built on the 3D bone when you let go. Draw again for a branch. Use Hide in the X-ray box to check the 3D bone.`
    : `<b>Draw the fracture line on the ${esc(short)}.</b> Drag along the bone where the crack runs (as on the X-ray); it is tidied into a clean crack when you let go. Draw again for a branch. Drag beside the bone to turn it.`;
  setStep(3);
  const xb = $('#inj-draw-xray'); if (xb) xb.hidden = !xo || xo.hasPicture();
}
function endDraw() {
  const d = state.draw; state.draw = null; controls.enabled = true; document.body.classList.remove('drawing');
  if (d.line) { scene.remove(d.line); d.line.geometry.dispose(); }
  if (!d.keep && d.idx != null) { // left without Done: take the drawing back out
    injuries.set(d.before); if (injUndo.length && injUndo[injUndo.length - 1] === d.undoMark) injUndo.pop(); updateInjHist();
  } else if (d.idx != null) { state.focusInj = injuries.list[d.idx]; toast('Fracture line added. Use its "How bad" slider to show a hairline crack, an open crack or a displaced break.', 4200); }
}
function drawUpdateButtons() { const d = state.draw; $('#inj-draw-undo').disabled = !d?.strokes.length; $('#inj-draw-done').disabled = !d?.strokes.length; }
// the drawn point on the bone under the pointer: { w: world point (for the live line), l: point in the bone's own coordinates }
// `near` (start of a line): a press just beside the bone's edge still starts the line on the edge (tracing a break on an
// X-ray often starts right at the bone's outline)
function drawHit(e, near = false) {
  const r = canvas.getBoundingClientRect(), mesh = meshes[state.draw.id]; if (!mesh) return null;
  const at = (dx, dy) => { ray.setFromCamera(new THREE.Vector2(((e.clientX + dx - r.left) / r.width) * 2 - 1, -((e.clientY + dy - r.top) / r.height) * 2 + 1), camera); return ray.intersectObject(mesh, false)[0]; };
  let h = at(0, 0);
  if (!h && near) for (const d of [5, 10, 15]) { for (let k = 0; k < 8 && !h; k++) h = at(d * Math.cos((k * Math.PI) / 4), d * Math.sin((k * Math.PI) / 4)); if (h) break; }
  return h ? { w: h.point.clone(), l: new THREE.Vector3().fromArray(injuries.anchorFor(state.draw.id, h.point).p) } : null;
}
function drawLive() {
  const d = state.draw; if (d.line) { scene.remove(d.line); d.line.geometry.dispose(); d.line = null; }
  if (!d.cur || d.cur.length < 2) return;
  const g = new THREE.BufferGeometry().setFromPoints(d.cur.map((q) => q.w));
  d.line = new THREE.Line(g, drawLive.mat ||= new THREE.LineBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true }));
  d.line.renderOrder = 10; scene.add(d.line);
}
// rebuild the drawn injury from all strokes so far
function applyDrawn() {
  const d = state.draw, res = d.strokes.length ? injuries.buildPath(d.id, d.strokes.map((s) => s.map((q) => q.l))) : null;
  if (!res) {
    if (d.idx != null) { injuries.remove(d.idx); d.idx = null; }
  } else if (d.idx == null) {
    const before = injuries.list.slice();
    const inj = injuries.add(d.id, T.DRAWN, res.anchor, Math.random(), undefined, { path: res.path });
    if (!inj) { d.strokes.pop(); $('#inj-tap-msg').textContent = 'This structure already has the maximum of 6 injuries.'; }
    else { d.idx = injuries.list.length - 1; d.undoMark = before; injUndo.push(before); injRedo.length = 0; }
  } else {
    injuries.list[d.idx] = { ...injuries.list[d.idx], path: res.path, anchor: res.anchor }; injuries.rebuild();
  }
  drawUpdateButtons(); updateInjHist(); renderInjuryList();
}
canvas.addEventListener('pointerdown', (e) => {
  if (!drawing() || !e.isPrimary || e.button > 0) return;
  const q = drawHit(e, true); if (!q) return; // off the bone: the view turns as usual
  e.stopImmediatePropagation(); e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  controls.enabled = false;
  Object.assign(state.draw, { cur: [q], pid: e.pointerId });
}, { capture: true });
canvas.addEventListener('pointermove', (e) => {
  const d = state.draw; if (!d?.cur || e.pointerId !== d.pid) return;
  e.stopImmediatePropagation();
  const q = drawHit(e), sc = CFG.injuryScale ?? 1;
  if (q && q.l.distanceTo(d.cur[d.cur.length - 1].l) > 0.04 * sc) { d.cur.push(q); drawLive(); }
}, { capture: true });
const drawUp = (e) => {
  const d = state.draw; if (!d?.cur || e.pointerId !== d.pid) return;
  e.stopImmediatePropagation(); controls.enabled = true;
  const s = d.cur; d.cur = null; drawLive();
  if (s.length > 1) { d.strokes.push(s); applyDrawn(); }
};
canvas.addEventListener('pointerup', drawUp, { capture: true });
canvas.addEventListener('pointercancel', drawUp, { capture: true });

function renderInjuryList() {
  const list = injuries ? injuries.list : [];
  embedChanged(embedState);
  $('#inj-listwrap').hidden = list.length === 0;
  const fi = renderFocus();
  $('#inj-list').innerHTML = list.map((inj, i) => { const s = injurySentence(inj);
    // one condition shown on several bones (for example rheumatoid knuckles): explain it once, then point back to it
    const first = inj.k ? list.findIndex((x) => x.k === inj.k && x.type === inj.type) : i;
    if (first >= 0 && first < i) return `<li class="same"><span class="num">${i + 1}</span><span><b>${s.title}.</b>${otaTag(inj)} <span class="muted">Same condition as ${first + 1}.</span>${sevRow(inj, i)}</span><button class="rm" data-rm="${i}" aria-label="Remove injury ${i + 1}">×</button></li>`;
    return `<li><span class="num">${i + 1}</span><span><b>${s.title}.</b>${otaTag(inj)} ${shortCard(s.text)}${moreLink(inj)}${sevRow(inj, i)}</span><button class="rm" data-rm="${i}" aria-label="Remove injury ${i + 1}">×</button></li>`; }).join('');
  // the focus card already shows its injury and that structure's treatment chip: the list shows the rest
  const inCard = (inj, i) => fi >= 0 && (i === fi || (inj.id === list[fi].id && isTreatment(inj.type)));
  list.forEach((inj, i) => { if (inCard(inj, i)) $('#inj-list').children[i]?.classList.add('is-focus'); });
  $('#inj-listwrap').classList.toggle('only-focus', fi >= 0 && list.every(inCard));
  if (injuries?.hideTx) list.forEach((inj, i) => { if (isTreatment(inj.type)) $('#inj-list').children[i]?.classList.add('tx-hidden'); });
  $('#inj-list').querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { recordInj(); injuries.remove(Number(b.dataset.rm)); state.lastQuick = null; $('#inj-move').hidden = true; renderInjuryList(); }));
  renderHeal();
  wireSeverity();
  // tags
  const tags = $('#tags');
  tags.innerHTML = list.map((_, i) => `<div class="tag"${PATIENT ? ` role="button" tabindex="0" aria-label="Read about injury ${i + 1}"` : ''}>${i + 1}</div>`).join('');
  if (PATIENT) {
    renderPatientStory();
    const n = list.length;
    const ni = list.filter((x) => !isTreatment(x.type)).length, nt = n - ni;
    $('#pt-sum').textContent = !n ? '' : ni ? `${ni} ${ni === 1 ? 'injury' : 'injuries'}${nt ? (nt === 1 ? ' and its treatment' : ' and treatments') : ''} marked by your clinician` : `${nt === 1 ? 'Treatment' : 'Treatments'} marked by your clinician`;
    $('#injury').classList.toggle('pt-empty', !n);
    [...tags.children].forEach((t, i) => t.addEventListener('click', () => {
      setPatientCard(true);
      const li = $('#inj-list').children[i]; li?.classList.add('flash'); setTimeout(() => li?.classList.remove('flash'), 1600); li?.scrollIntoView({ block: 'nearest' });
      if (innerWidth > 760) select(list[i].id);
    }));
  }
  frameFreeArea();
}
// ---------- focus card (v0.40): the injury being explained, pinned at the top of the injury panel ----------
// One card holds what a consult needs in a few taps: how bad (Mild, Moderate, Severe, with a fine slider), a treatment chip
// that puts the plate, nail, screws, cast, brace, graft or replacement straight onto the injury, and Before / After.
const TX_SHORT = { 61: 'Plate', 62: 'Rod (nail)', 63: 'Screws', 64: 'Cast', 65: 'Brace', 66: 'Graft', 67: 'Replacement',
  101: 'Repair', 102: 'Trim', 103: 'Injection', 104: 'Fusion', 105: 'Cement', 106: 'Wiring', 107: 'Pins', 108: 'Frame', 109: 'Release', 110: 'Discectomy' };
const SEV3 = [['Mild', 15], ['Moderate', 50], ['Severe', 85]];
const sev3Of = (v) => (v < 34 ? 0 : v <= 66 ? 1 : 2);
const METAL = INSIDE_TX;
function setSev(i, v) { const old = injuries.list[i]; injuries.setSeverity(i, v); if (old && state.focusInj === old) state.focusInj = injuries.list[i]; embedChanged(embedState); }
function focusIndex() {
  const list = injuries ? injuries.list : [];
  if (PATIENT || !list.length) { state.focusInj = null; return -1; }
  let i = state.focusInj ? list.indexOf(state.focusInj) : -1;
  if (i < 0) { for (let k = list.length - 1; k >= 0; k--) if (!isTreatment(list[k].type)) { i = k; break; } state.focusInj = i >= 0 ? list[i] : null; }
  return i;
}
const baSwitch = () => `<div class="seg ba" role="group" aria-label="Before or after treatment"><button data-ba="before" aria-pressed="${!!injuries.hideTx}">Before</button><button data-ba="after" aria-pressed="${!injuries.hideTx}">After treatment</button></div>`;
function mountFocus() {
  if (PATIENT || $('#inj-focus')) return;
  const f = document.createElement('div'); f.id = 'inj-focus'; f.hidden = true;
  $('#injury .steps').before(f);
  f.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const i = focusIndex(); if (i < 0) return;
    if (b.dataset.sev3) { recordInj(); setSev(i, Number(b.dataset.sev3)); renderInjuryList(); }
    else if (b.dataset.tx) setTreatment(i, Number(b.dataset.tx));
    else if (b.dataset.ba) setBefore(b.dataset.ba === 'before');
    else if (b.hasAttribute('data-heal-open')) openHeal(i);
    else if (b.hasAttribute('data-rx')) openRecovery(injuries.list[i]);
    else if (b.hasAttribute('data-rm-focus')) { recordInj(); injuries.remove(i); state.focusInj = null; state.lastQuick = null; $('#inj-move').hidden = true; renderInjuryList(); }
  });
}
function renderFocus() {
  const f = $('#inj-focus'); if (!f) return -1;
  const i = focusIndex();
  f.hidden = i < 0;
  $('#injury').classList.toggle('has-focus', i >= 0);
  if (i < 0) { f.innerHTML = ''; return -1; }
  const inj = injuries.list[i], s = injurySentence(inj);
  const txTypes = injuryTypesFor(inj.id).filter((t) => t.treatment);
  const onTx = injuries.list.filter((x) => x.id === inj.id && isTreatment(x.type));
  const sv = hasSeverity(inj.type) ? sevOf(inj) : null;
  f.innerHTML = `<div class="fc-head"><span class="num">${i + 1}</span><div><b>${s.title}.</b>${otaTag(inj)} ${shortCard(s.text)}${moreLink(inj)}</div><button class="rm" data-rm-focus aria-label="Remove this injury">×</button></div>`
    + (sv != null ? `<div class="fc-row"><span class="fc-lab">How bad</span><div class="seg" role="group" aria-label="How bad">${SEV3.map(([w, v], k) => `<button data-sev3="${v}" aria-pressed="${sev3Of(sv) === k}">${w}</button>`).join('')}</div>`
      + `<span class="sev fine"><input type="range" min="0" max="100" step="5" value="${sv}" data-sev="${i}" aria-label="Fine adjust how bad" aria-valuetext="${sevWord(sv)}"><output>${sevWord(sv)}</output></span></div>` : '')
    + (txTypes.length ? `<div class="fc-row"><span class="fc-lab">Treatment</span><div class="chips tx">${txTypes.map((t) => `<button data-tx="${t.type}" aria-pressed="${onTx.some((x) => x.type === t.type)}" title="${esc(t.sub)}">${TX_SHORT[t.type] || t.label}</button>`).join('')}</div></div>` : '')
    + (onTx.length && !Number.isFinite(inj.hw) ? `<div class="fc-row">${baSwitch()}</div>` : '')
    + (healPlan(inj) && !Number.isFinite(inj.hw) ? '<div class="fc-row"><span class="fc-lab">Recovery</span><button class="heal-open" data-heal-open>📅 Healing week by week</button></div>' : '')
    + (planOf(inj) ? `<div class="fc-row"><button class="rx-open" data-rx>Recovery plan and exercises ›</button></div>` : '');
  return i;
}
// a treatment chip: one treatment per structure at a time (tap another to swap, tap the same one to take it off)
function setTreatment(i, type, { quiet = false } = {}) {
  const inj = injuries.list[i]; if (!inj) return;
  recordInj();
  const had = injuries.list.some((x) => x.id === inj.id && x.type === type);
  injuries.set(injuries.list.filter((x) => !(x.id === inj.id && isTreatment(x.type))));
  if (!had) {
    const added = injuries.add(inj.id, type, { ...inj.anchor, p: inj.anchor.p.slice(), n: inj.anchor.n.slice() });
    if (!added) toast('This structure already has the maximum of 6 injuries.');
    else {
      // metal sits inside the bone: show the bone see-through so it can be seen
      if (METAL.includes(type) && !state.xray) { state.xray = true; applyVisibility(); }
      if (!quiet) toast(`${TX_SHORT[type] || 'Treatment'} added. Tap Before and After to compare.`, 3000);
    }
  }
  renderInjuryList();
}
// Before / After: "Before" hides the treatment parts (a fixed break shows out of line again); nothing else changes
function setBefore(on, { quiet = false } = {}) {
  if (!injuries || !!injuries.hideTx === on) return;
  injuries.hideTx = on; injuries.rebuild();
  if (!quiet) renderInjuryList();
}
// After a quick pick or a new injury, the long list of injury types folds away behind one button
function collapseTypes(on) {
  const st = $('#inj-step2'); let b = $('#inj-types-toggle');
  if (!b) {
    b = document.createElement('button'); b.id = 'inj-types-toggle'; b.className = 'types-toggle'; $('#inj-types').before(b);
    b.addEventListener('click', () => collapseTypes(!st.classList.contains('types-collapsed')));
  }
  const mine = !!(state.focusInj && state.focusInj.id === state.injTarget);
  st.classList.toggle('types-collapsed', on && mine);
  b.hidden = !mine;
  const n = $('#inj-types').querySelectorAll('button').length, short = STRUCTURES[state.injTarget]?.short || 'structure';
  b.textContent = on && mine ? `Other injury types for the ${short} (${n})` : 'Hide the list of injury types';
  b.setAttribute('aria-expanded', String(!(on && mine)));
}

// ---------- healing week by week (v0.45, for doctor review) ----------
// A card under the focus card: a timeline from the day of the injury to remodelling, the stage at the chosen week, the
// milestones, and a complication the clinician can choose to show. The model follows the week: the break line fills in, a
// collar of new bone (callus) grows and slims down again, and in X-ray view the new bone shows brighter as it hardens.
// Typical ranges only; the clinician-only box holds the ranges used, the sources and '?' marks for unchecked figures.
function alongOf(inj) {
  const g = meshes[inj.id]?.geometry; if (!g || !inj.anchor?.p) return 0.5;
  if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox;
  return (inj.anchor.p[1] - b.min.y) / Math.max(1e-6, b.max.y - b.min.y);
}
const healPlan = (inj) => planFor(inj, injuries ? injuries.list : [], alongOf(inj));
const healIdx = () => (injuries ? injuries.list.findIndex((x) => Number.isFinite(x.hw)) : -1);
const healStops = (plan) => STOPS.filter((s) => s <= plan.max);
const stopIdx = (stops, w) => { let k = 0; for (let j = 0; j < stops.length; j++) if (Math.abs(stops[j] - w) < Math.abs(stops[k] - w)) k = j; return k; };
const fracIdx = (stops, w) => { for (let j = 0; j < stops.length - 1; j++) if (w <= stops[j + 1]) return j + (w - stops[j]) / (stops[j + 1] - stops[j]); return stops.length - 1; };
let healPlayT = null;
function setHeal(i, patch) {
  const old = injuries.list[i]; if (!old) return;
  const nu = { ...old, ...patch }; for (const k of Object.keys(patch)) if (patch[k] === undefined) delete nu[k];
  injuries.list[i] = nu; if (state.focusInj === old) state.focusInj = nu;
  injuries.rebuild();
}
function openHeal(i) {
  const inj = injuries.list[i]; if (!inj || !healPlan(inj)) return;
  recordInj();
  injuries.list.forEach((x, k) => { if (k !== i && Number.isFinite(x.hw)) { const y = { ...x }; delete y.hw; delete y.hc; injuries.list[k] = y; } });
  injuries.hideTx = false;
  // a break heals inside the bone: show the bone see-through (casts too) so the new bone can be seen
  if (healPlan(inj).visual === 'bone' && !state.xray) { state.xray = true; applyVisibility(); }
  setHeal(i, { hw: 0 });
  renderInjuryList();
  $('#heal')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function closeHeal() {
  stopHealPlay();
  recordInj();
  injuries.list.forEach((x, k) => { if (Number.isFinite(x.hw) || x.hc) { const y = { ...x }; delete y.hw; delete y.hc; if (state.focusInj === x) state.focusInj = y; injuries.list[k] = y; } });
  injuries.rebuild(); renderInjuryList();
}
function stopHealPlay() { clearTimeout(healPlayT); healPlayT = null; const b = $('#heal [data-heal-play]'); if (b) { b.textContent = '▶'; b.setAttribute('aria-label', 'Play the healing'); } }
function playHeal() {
  if (healPlayT) { stopHealPlay(); return; }
  const i = healIdx(), inj = injuries.list[i], plan = inj && healPlan(inj); if (!plan) return;
  const stops = healStops(plan); let k = stopIdx(stops, inj.hw); if (k >= stops.length - 1) k = -1;
  const b = $('#heal [data-heal-play]'); if (b) { b.textContent = '❚❚'; b.setAttribute('aria-label', 'Pause'); }
  const step = () => {
    k++; const j = healIdx(); if (j < 0 || k >= stops.length) { stopHealPlay(); return; }
    setHeal(j, { hw: stops[k] }); updateHeal();
    healPlayT = k < stops.length - 1 ? setTimeout(step, k < 4 ? 900 : 1300) : (stopHealPlay(), null);
  };
  step();
}
function mountHeal() {
  if ($('#heal')) return;
  const d = document.createElement('div'); d.id = 'heal'; d.className = 'heal'; d.hidden = true;
  if (PATIENT) $('#inj-listwrap').after(d); else ($('#inj-focus') || $('#injury .steps')).after(d);
  let raf = 0;
  d.addEventListener('input', (e) => {
    const r = e.target.closest('[data-heal-w]'); if (!r) return;
    stopHealPlay();
    const i = healIdx(), plan = healPlan(injuries.list[i]); if (!plan) return;
    const w = healStops(plan)[Number(r.value)];
    const old = injuries.list[i]; injuries.list[i] = { ...old, hw: w }; if (state.focusInj === old) state.focusInj = injuries.list[i];
    updateHeal();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(() => injuries.rebuild());
  });
  d.addEventListener('change', (e) => {
    const s = e.target.closest('[data-heal-comp]'); if (!s) return;
    const i = healIdx(); if (i < 0) return;
    recordInj(); setHeal(i, { hc: s.value || undefined }); renderHeal();
  });
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-heal-close')) closeHeal();
    else if (b.hasAttribute('data-heal-play')) playHeal();
    else if (b.dataset.healGo != null) { stopHealPlay(); const i = healIdx(); if (i >= 0) { setHeal(i, { hw: Number(b.dataset.healGo) }); updateHeal(); } }
    else if (b.hasAttribute('data-heal-xray')) { setRadio(!state.radio); b.setAttribute('aria-pressed', String(state.radio)); }
  });
}
// the whole card (on open, a new complication, a new treatment or severity)
function renderHeal() {
  const el = $('#heal'); if (!el) return;
  const i = healIdx(), inj = i >= 0 ? injuries.list[i] : null, plan = inj && healPlan(inj);
  if (!plan) { el.hidden = true; el.innerHTML = ''; stopHealPlay(); return; }
  el.hidden = false;
  const stops = healStops(plan), comps = compsFor(plan);
  if (inj.hc && !comps.includes(inj.hc)) { const y = { ...inj }; delete y.hc; injuries.list[i] = y; }
  const ticks = plan.milestones.map((m) => `<i style="left:${(fracIdx(stops, Math.min(m.at, plan.max)) / (stops.length - 1)) * 100}%" title="${esc(m.label)}"></i>`).join('');
  const short = STRUCTURES[inj.id]?.short || '';
  el.innerHTML = `<div class="hl-head"><div><div class="eyebrow">Healing, week by week</div><b>${esc(plan.title)}</b><small> · ${esc(short)}</small></div>${PATIENT ? '' : '<button class="rm" data-heal-close aria-label="Close the healing timeline">×</button>'}</div>
    <div class="hl-time"><button class="hl-play" data-heal-play aria-label="Play the healing">▶</button><b class="hl-when"></b><span class="hl-phase"></span>${plan.visual === 'bone' ? `<button class="hl-xr" data-heal-xray aria-pressed="${state.radio}" title="See the new bone as on an X-ray">X-ray</button>` : ''}</div>
    <div class="hl-track"><input type="range" min="0" max="${stops.length - 1}" step="1" data-heal-w aria-label="Time since the injury"><div class="hl-ticks" aria-hidden="true">${ticks}</div><div class="hl-ends"><span>Day 0</span><span>${weekLabel(stops[stops.length - 1])}</span></div></div>
    <div class="hl-dyn"></div>
    <p class="note">${esc(plan.sayRange)} These are typical times, not a prediction: your own team will say what applies to you.</p>
    ${PATIENT ? '' : `<label class="hl-comp-pick"><span class="fc-lab">Show a complication</span><select data-heal-comp><option value="">None: typical healing</option>${comps.map((c) => `<option value="${c}"${inj.hc === c ? ' selected' : ''}>${esc(COMPLICATIONS[c].label)}</option>`).join('')}</select></label>`}
    <div class="hl-comp-box"></div>
    ${PATIENT ? '' : `<details class="hl-dr"><summary>For clinicians: ranges and sources</summary><p>${esc(plan.dr)}</p><p class="hl-dr-comp"></p><ul>${plan.src.map((k) => SOURCES[k]).filter(Boolean).map((s) => `<li>${s.url ? `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.cite)}</a>` : esc(s.cite)}: ${esc(s.note)}</li>`).join('')}</ul><p class="muted">'?' = not yet checked against its source by a clinician. Hidden on patient links.</p></details>`}`;
  updateHeal();
}
// the parts that follow the week (cheap, so dragging the slider stays smooth)
function updateHeal() {
  const el = $('#heal'); if (!el || el.hidden) return;
  const i = healIdx(), inj = injuries.list[i], plan = inj && healPlan(inj); if (!plan) return;
  const stops = healStops(plan), w = inj.hw, st = healState(plan, w, inj.hc), ph = plan.phases[st.phase];
  const r = el.querySelector('[data-heal-w]'); r.value = String(stopIdx(stops, w)); r.setAttribute('aria-valuetext', `${weekLabel(w)}: ${ph.name}`);
  el.querySelector('.hl-when').textContent = weekLabel(w);
  el.querySelector('.hl-phase').textContent = ph.name;
  const c = inj.hc && COMPLICATIONS[inj.hc];
  const stages = plan.phases.map((p, k) => `<button class="hl-stage${k === st.phase ? ' on' : k < st.phase ? ' done' : ''}" data-heal-go="${p.from}" aria-pressed="${k === st.phase}">${esc(p.name)}</button>`).join('');
  const nonu = c && (inj.hc === 'nonunion' || inj.hc === 'implant') && w >= plan.U;
  const say = nonu ? 'The bone has not joined: the break line is still open and only a thin collar of new bone has formed.' : ph.say;
  const ms = plan.milestones.map((m) => { const done = w >= m.at - 1e-6, now = Math.abs(w - m.at) < 0.75 || (m.at > w && !plan.milestones.some((x) => x.at > w && x.at < m.at));
    return `<li class="${done ? 'done' : now ? 'next' : ''}"><button data-heal-go="${m.at}">${done ? '✓' : '○'} ${esc(m.label)}</button> <small>${esc(m.range)}</small>${m.say && now && !done ? `<span class="muted"> ${esc(m.say)}</span>` : ''}</li>`; }).join('');
  el.querySelector('.hl-dyn').innerHTML = `<div class="hl-stages">${stages}</div><p class="hl-say">${esc(say)}</p>${plan.visual === 'bone' && ph.xray ? `<p class="hl-xray"><b>On an X-ray:</b> ${esc(nonu ? 'A gap or line is still seen across the bone.' : ph.xray)}</p>` : ''}<div class="hl-ms"><b>Milestones</b><ul>${ms}</ul></div>`;
  el.querySelector('.hl-comp-box').innerHTML = c ? `<div class="hl-comp"><b>${esc(c.label)}</b><p>${esc(c.sayPt)}</p><p><b>Watch for:</b> ${esc(c.signs)}</p><small class="muted">On the model: ${esc(c.visual)}</small></div>` : '';
  const drc = el.querySelector('.hl-dr-comp'); if (drc) drc.textContent = c ? `${c.label}: ${c.dr} Source: ${SOURCES[c.src]?.cite || ''}.` : '';
}

// ---------- recovery plan and handout (v0.47): injury -> treatment -> rehab -> return to sport, home exercises, printed handout ----------
// ---------- exercise player (v0.62): home exercises played on this page's model ----------
let exPlayer = null, exSaved = null, exCam = null;
function wireExercises() {
  if (!['hand', 'leg'].includes(LIMB) || !RIGS[LIMB]) return;
  exPlayer = mountExercisePlayer({
    getPose: ensurePose, flyTo, meshes,
    beforeStart: () => { closePopovers(); closeDialog(); movePanel?.close(); movePanel?.stopPlay(); select(null); if (!exCam) exCam = { p: camera.position.clone(), t: controls.target.clone() }; },
    setView(v) {
      if (v) {
        if (!exSaved) exSaved = { tissues: state.tissues ? [...state.tissues] : null, peel: state.peel, xray: state.xray };
        if (state.radio) state.radio = false;
        state.xray = false;
        state.exView = { inside: v.inside, targets: new Set(v.targets) };
        setTissues(v.inside ? (LIMB === 'leg' ? ['bone', 'cartilage', 'tendon', 'ligament'] : ['bone', 'tendon', 'nerve', 'ligament']) : ['skin']);
      } else {
        state.exView = null;
        if (exSaved) { state.peel = exSaved.peel; state.xray = exSaved.xray; setTissues(exSaved.tissues); }
        exSaved = null;
      }
    },
    afterStop: () => { movePanel?.sync(); if (exCam) { flyTo(exCam.t, exCam.p.clone().sub(exCam.t), exCam.p.distanceTo(exCam.t), 800); exCam = null; } },
    layout: () => frameFreeArea(),
  });
  // the Move panel lists the exercises too
  const mp = $('#move-panel');
  if (mp) {
    const ids = Object.keys(ANIMS).filter((k) => ANIMS[k].page === LIMB && EXERCISES[k]);
    mp.insertAdjacentHTML('beforeend', `<div class="mv-h">Exercises (animated)</div><div class="pop-row presets mv-ex">${ids.map((k) => `<button class="mini" data-ex="${k}">${esc(EXERCISES[k].name)}</button>`).join('')}</div>`);
    mp.querySelector('.mv-ex').addEventListener('click', (e) => { const b = e.target.closest('[data-ex]'); if (b) exPlayer.start(b.dataset.ex); });
  }
}
// "Show me" on an exercise: play it here, or open the page that has the right model
// on the whole body by default (Suri, Dec 9: sitting or standing, not one part); close up on the hand or leg page if asked
function showExercise(id, close = false, cond = '') {
  const a = ANIMS[id]; if (!a) return;
  if (close && exPlayer && a.page === LIMB) { exPlayer.start(id); return; }
  const u = new URL(`${close ? a.page : 'exercises'}.html`, location.href);
  u.searchParams.set('ex', id); if (cond && !close) u.searchParams.set('cond', cond);
  for (const k of ['patient', 'side', 'embed']) if (QS.has(k)) u.searchParams.set(k, QS.get(k));
  location.href = u.toString();
}

function planOf(inj) {
  if (!inj || isTreatment(inj.type)) return null;
  const c = inj.k && COMMON.find((x) => x.key === inj.k);
  return rxPlanFor({ key: inj.k, kind: injuryKind(inj.id), type: inj.type, limb: LIMB, kids: !!c?.kids });
}
// the injury the patient's plan is about: the first one with a plan
function rxInjury() { return (injuries ? injuries.list : []).find((x) => planOf(x)) || null; }
// with an operation or not: the clinician's choice (kept in the link), else "operation" when the structure has a treatment part
// that means one (plate, nail, screws, graft, replacement), else the plan's usual route
function rxRoute(inj, plan) {
  if (!plan.both) return !!plan.opDefault;
  if (state.rxOp != null) return state.rxOp;
  if (injuries.list.some((x) => x.id === inj.id && [T.PLATE, T.ROD, T.SCREWS, T.GRAFT, T.REPLACE].includes(x.type))) return true;
  return !!plan.opDefault;
}
function openRecovery(inj) {
  const plan = planOf(inj); if (!plan) return;
  const op = rxRoute(inj, plan), s = injurySentence(inj);
  openDialog(`Recovery plan: ${plan.title}`, `<p class="note rx-for">For <b>${esc(s.title)}</b>. ${RX_NOTE}</p>`
    + (plan.both ? `<div class="seg rx-route" role="group" aria-label="Treatment route">${PATIENT ? '' : ''}<button data-rxop="0" aria-pressed="${!op}">Without an operation</button><button data-rxop="1" aria-pressed="${op}">With an operation</button></div>` : '')
    + journeyHTML(plan, op)
    + `<p class="rx-flags"><b>When to get help.</b> ${esc(redFlags(plan))}</p>`
    + `<div class="row rx-actions"><button id="rx-print" class="primary">Print handout</button></div>`
    + '<p class="note">Preview content, for doctor and physiotherapist review.</p>');
  const body = $('#dlg-body');
  body.querySelectorAll('[data-rxop]').forEach((b) => b.addEventListener('click', () => { state.rxOp = b.dataset.rxop === '1'; openRecovery(inj); }));
  $('#rx-print').addEventListener('click', () => printHandout(inj));
  body.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => { closeDialog(); showExercise(b.dataset.ex, !!b.dataset.close, b.dataset.cond || ''); }));
}
// A one-to-two page handout: the picture, what it is, the journey, the exercises with steps, when to get help and a QR code back
// to the 3D explanation. It is laid out in a hidden block that only shows when printing (or saving as PDF).
async function printHandout(inj) {
  const plan = planOf(inj); if (!plan) return;
  const op = rxRoute(inj, plan), s = injurySentence(inj);
  let img = ''; try { img = composeImage({ list: false }).toDataURL('image/jpeg', 0.85); } catch { /* no picture */ }
  let link = location.href;
  if (!PATIENT) { try { link = withParam(await shareLink({ ...getSnap(), pp: undefined }), 'patient'); } catch { /* keep the page link */ } }
  const ex = exercisesOf(plan, op);
  const others = injuries.list.filter((x) => x !== inj && !isTreatment(x.type)).map((x) => injurySentence(x).title);
  let h = $('#handout'); if (!h) { h = document.createElement('div'); h.id = 'handout'; document.body.appendChild(h); }
  h.innerHTML = `<header><div><h1>${esc(plan.title)}: your recovery plan</h1><p>${esc(CFG.title)} · ${new Date().toLocaleDateString()} · v${APP_VERSION}</p></div>${link.length < 2600 ? `<div class="ho-qr">${qrSvg(link)}<span>Scan to see it in 3D</span></div>` : ''}</header>`
    + (img ? `<img class="ho-img" src="${img}" alt="The 3D view your clinician showed">` : '')
    + `<h2>What it is</h2><p><b>${esc(s.title)}.</b> ${esc(s.text)}</p>${others.length ? `<p class="ho-small">Also shown: ${others.map(esc).join('; ')}.</p>` : ''}`
    + `<h2>Your journey${plan.both ? (op ? ' (with an operation)' : ' (without an operation)') : ''}</h2>${journeyHTML(plan, op, { exercises: false })}`
    + (ex.length ? `<h2>Home exercises</h2><p class="ho-small">Your physiotherapist will tell you which to start with and when to move on (each stage above lists its exercises).</p><ol class="ho-ex">${ex.map((id) => exerciseHTML(id)).join('')}</ol>` : '')
    + `<div class="ho-flags"><b>When to get help.</b> ${esc(redFlags(plan))}</div>`
    + `<p class="ho-small">${esc(RX_NOTE)} Educational illustration, not for diagnosis. Anatomy: BodyParts3D, © The Database Center for Life Science, CC BY 4.0 (modified).</p>`
    + '<div class="ho-notes"><b>Notes from your clinician</b></div>';
  // the stage list names its exercises in the handout (the steps are in the exercise section)
  h.querySelectorAll('.rx-stage').forEach((li, k) => { const st = stagesFor(plan, op)[k]; if (st?.ex?.length) li.querySelector('div').insertAdjacentHTML('beforeend', `<p class="ho-small">Exercises: ${st.ex.map((id) => esc(EX_NAME(id))).join(', ')}</p>`); });
  document.documentElement.classList.add('printing-handout');
  const done = () => { document.documentElement.classList.remove('printing-handout'); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  setTimeout(() => { window.print(); setTimeout(done, 1500); }, 60);
}
// ---------- patient story (v0.40): a guided replay, Before / After, and ways to keep the explanation ----------
let storyT = [];
function mountPatientStory() {
  if (!PATIENT || $('#pt-story')) return;
  const d = document.createElement('div'); d.id = 'pt-story'; d.className = 'pt-story patient-only';
  $('#inj-listwrap').after(d); // after the injury text, so the patient reads what it is first
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ba) { stopStory(); setBefore(b.dataset.ba === 'before'); }
    else if (b.id === 'pt-play') playStory();
    else if (b.id === 'pt-send') { try { await navigator.share({ title: CFG.title, text: 'What my clinician showed me', url: location.href }); } catch { /* closed */ } }
    else if (b.id === 'pt-copy') { try { await navigator.clipboard.writeText(location.href); toast('Link copied. Paste it into a message or a note to keep it.'); } catch { toast('Copy did not work here. Bookmark this page instead.'); } }
    else if (b.id === 'pt-pic') saveImage();
    else if (b.id === 'pt-rx') openRecovery(rxInjury());
  });
}
function renderPatientStory() {
  const d = $('#pt-story'); if (!d) return;
  const n = injuries ? injuries.list.length : 0, tx = n && injuries.list.some((x) => isTreatment(x.type));
  d.hidden = !n;
  d.innerHTML = `<div class="pt-row"><button id="pt-play" class="primary">▶ Play the explanation</button>${tx ? baSwitch() : ''}</div>
    ${rxInjury() ? '<div class="pt-row"><button id="pt-rx">Your recovery plan and exercises ›</button></div>' : ''}
    <div class="pt-keep"><b>Keep this explanation</b><div class="pt-row">${navigator.share ? '<button id="pt-send">Send to my family…</button>' : ''}<button id="pt-copy">Copy link</button><button id="pt-pic">Save picture</button></div>
    <p class="note">This link is your copy. Nothing about you is stored on our server, so keep the link or the picture to see this again.</p></div>`;
}
function stopStory() { storyT.forEach(clearTimeout); storyT = []; }
// whole part first (the numbers show where), then fly in to the clinician's view; with a treatment: before, then after
function playStory() {
  stopStory();
  const sn = clinicianSnap; if (!sn || !sn.c) return;
  const tx = injuries.list.some((x) => isTreatment(x.type));
  if (tx) setBefore(true);
  resetView();
  toast(`Your ${CFG.part}: the numbers show where`, 2200);
  storyT.push(setTimeout(() => {
    const tgt = new THREE.Vector3(sn.c[3], sn.c[4], sn.c[5]), pos = new THREE.Vector3(sn.c[0], sn.c[1], sn.c[2]);
    flyTo(tgt, pos.clone().sub(tgt), pos.distanceTo(tgt), 1600);
    setPatientCard(true);
    if (tx) toast('Before treatment', 2200);
  }, 2200));
  if (tx) storyT.push(setTimeout(() => { setBefore(false); toast('After treatment', 3000); }, 7200));
}
const _tp = new THREE.Vector3();
function updateTags() {
  if (!injuries) return;
  const els = $('#tags').children; const w = canvas.clientWidth, h = canvas.clientHeight;
  injuries.list.forEach((inj, i) => {
    const el = els[i]; if (!el) return;
    _tp.copy(injuries.tagPoint(inj));
    const n = new THREE.Vector3().fromArray(inj.anchor.n);
    _tp.addScaledVector(n, 0.35).project(camera);
    el.style.left = `${(_tp.x * 0.5 + 0.5) * w}px`; el.style.top = `${(-_tp.y * 0.5 + 0.5) * h}px`;
    el.style.display = _tp.z < 1 && !(injuries.hideTx && isTreatment(inj.type)) ? '' : 'none';
  });
}
// The injury picker, grouped by part of the body (the nearest "Go to" region) and then by tissue
const TISSUE_PLURAL = { Bone: 'bones', Ligament: 'ligaments', Tendon: 'tendons', Meniscus: 'menisci', Labrum: 'labrum', Disc: 'discs' };
function groupedInjuryOptions() {
  const regs = Object.entries(REGIONS).filter(([k, r]) => k !== CFG.home.region && !/\(from /.test(r.label));
  const groups = new Map();
  for (const [id, s] of Object.entries(STRUCTURES)) {
    if (!injuryKind(id) || !meshes[id]) continue;
    const g = meshes[id].geometry; if (!g.boundingBox) g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    let best = null, bd = Infinity;
    for (const [, r] of regs) { const d = c.distanceTo(new THREE.Vector3(...r.target)) / Math.sqrt(r.dist); if (d < bd) { bd = d; best = r.label; } }
    const key = `${best || CFG.part} · ${TISSUE_PLURAL[s.group] || s.group.toLowerCase()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push([id, s]);
  }
  const order = regs.map(([, r]) => r.label);
  return [...groups.entries()].sort((a, b) => order.indexOf(a[0].split(' · ')[0]) - order.indexOf(b[0].split(' · ')[0]) || a[0].localeCompare(b[0]))
    .map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(([id, s]) => `<option value="${id}">${esc(s.name)}</option>`).join('')}</optgroup>`).join('');
}
// "Best view" of a structure: the camera direction and see-through setting of its first common injury
function bestView(id, c = COMMON.find((x) => x.limb === LIMB && x.id === id)) {
  if (!c || !meshes[id]) return false;
  // deep structures: see-through bone, or cut away everything outside the joint (state.quickJoint: set here, so cleared here)
  if (c.joint) { setJoint(c.joint, { fly: false }); state.quickJoint = true; } else if (state.quickJoint) { setJoint(null, { fly: false }); state.quickJoint = false; }
  for (const h of state.quickHidden || []) state.hidden.delete(h);
  state.quickHidden = (c.hide || []).filter((h) => meshes[h] && !state.hidden.has(h));
  for (const h of state.quickHidden) state.hidden.add(h);
  state.xray = !!c.xray; applyVisibility();
  const p = spotOn(id, c.at, c.from);
  zoomStack.length = 0;
  flyTo(p, new THREE.Vector3(...(c.look || c.from)), c.dist || focusRadius(id) * 5 + 9, 800);
  document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('on'));
  return true;
}
// where the tag of a common injury goes: the first surface of the structure seen from `from`, through the point `at`
const _ray2 = new THREE.Raycaster(); _ray2.firstHitOnly = true;
function spotOn(id, at = [0.5, 0.5, 0.5], from = [0, 0, 1]) {
  const mesh = meshes[id], g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox;
  const p = new THREE.Vector3(...[0, 1, 2].map((i) => THREE.MathUtils.lerp(b.min.getComponent(i), b.max.getComponent(i), at[i]))).add(mesh.position);
  const d = new THREE.Vector3(...from).normalize();
  _ray2.set(p.clone().addScaledVector(d, 300), d.clone().negate());
  const hit = _ray2.intersectObject(mesh, false)[0];
  if (hit) return hit.point.clone();
  return g.boundsTree.closestPointToPoint(p.clone().sub(mesh.position)).point.add(mesh.position);
}
// undo what a quick-pick changed in the view (hidden bones, joint cut)
function clearQuick() {
  for (const h of state.quickHidden || []) state.hidden.delete(h);
  state.quickHidden = [];
  if (state.quickJoint) { state.quickJoint = false; setJoint(null, { fly: false }); }
  applyVisibility();
}
function applyCommon(c, { quiet = false } = {}) {
  if (!c || !meshes[c.id] || !injuries.targets[c.id]) { toast('This injury is not available on this page.'); return false; }
  closePopovers();
  if (state.spread) { state.spread = 0; $('#spread').value = '0'; applySpread(); }
  if (state.mode !== 'injury') setMode('injury');
  revealFor(c.id); // after the mode change, which hides vessels and nerves
  chooseInjTarget(c.id);
  const types = injuryTypesFor(c.id), type = types.some((t) => t.type === c.type) ? c.type : types[0].type;
  const p = spotOn(c.id, c.at, c.from);
  const before = injuries.list.slice();
  if (!injuries.add(c.id, type, injuries.anchorFor(c.id, p), Math.random(), c.key)) { toast('This structure already has the maximum of 6 injuries.'); return false; }
  const qi = injuries.list.length - 1;
  // a condition with more than one part (for example stenosis: a disc bulge plus bone spurs) adds the others too
  // `dir` (v0.51): the direction a needle or wire comes from, kept as the anchor's normal (so share links keep it)
  for (const e of c.also || []) if (meshes[e.id] && injuries.targets[e.id] && (revealFor(e.id), true)) { const same = e.id === c.id, a = injuries.anchorFor(e.id, spotOn(e.id, e.at ?? (same ? c.at : undefined), e.from ?? (same ? c.from : undefined))); if (e.dir) a.n = new THREE.Vector3(...e.dir).normalize().toArray().map((x) => Math.round(x * 1000) / 1000); injuries.add(e.id, e.type, a, Math.random(), c.key); }
  injUndo.push(before); injRedo.length = 0; updateInjHist();
  state.lastQuick = qi; state.focusInj = injuries.list[qi];
  renderInjuryList(); setStep(2);
  $('#inj-move').hidden = false;
  bestView(c.id, c);
  if (!quiet) toast(`${c.label} shown. Pick another type, move the tag or add more.`, 3400);
  return true;
}

// ---------- embed kit (v0.43): links and host-page commands that open straight to an injury ----------
// injury=<common injury key> (same as pick=), severity=mild|moderate|severe|0..100, treatment=plate|rod|nail|screws|cast|
// brace|graft|replacement, show=before|after, style=xray|see-through, side=left|right, view=front|back|inside|outside
const DEEP_KEYS = ['pick', 'injury', 'severity', 'treatment', 'show', 'style'];
const TX_NAME = { 61: 'plate', 62: 'rod', 63: 'screws', 64: 'cast', 65: 'brace', 66: 'graft', 67: 'replacement',
  101: 'repair', 102: 'trim', 103: 'injection', 104: 'fusion', 105: 'kyphoplasty', 106: 'wiring', 107: 'pins', 108: 'fixator', 109: 'release', 110: 'discectomy' };
const TX_BY_NAME = { plate: 61, rod: 62, nail: 62, screws: 63, cast: 64, brace: 65, splint: 65, graft: 66, replacement: 67,
  repair: 101, trim: 102, meniscectomy: 102, injection: 103, fusion: 104, kyphoplasty: 105, cement: 105, vertebroplasty: 105, wiring: 106, pins: 107, kwires: 107, fixator: 108, frame: 108, release: 109, discectomy: 110 };
function linkOptions(qs) {
  const o = {}, low = (k) => (qs.get(k) || '').trim().toLowerCase();
  const inj = low('injury') || low('pick'); if (inj) o.injury = inj;
  const sv = low('severity');
  if (sv) { const w = { mild: 15, moderate: 50, severe: 85 }[sv]; const n = w ?? Number(sv); if (Number.isFinite(n)) o.severity = Math.max(0, Math.min(100, Math.round(n))); }
  const tx = low('treatment'); if (tx) o.treatment = TX_BY_NAME[tx] || -1;
  if (['before', 'after'].includes(low('show'))) o.show = low('show');
  const st = low('style').replace(/[^a-z]/g, ''); if (st === 'xray' || st === 'seethrough') o.style = st;
  if (['left', 'right'].includes(low('side'))) o.side = low('side');
  if (VIEWS[low('view')]) o.view = low('view');
  return o;
}
function lastInjuryIndex() { const l = injuries.list; for (let k = l.length - 1; k >= 0; k--) if (!isTreatment(l[k].type)) return k; return -1; }
function applyDeepLink(o) {
  const problems = [];
  if (o.side && o.side !== state.side) setSide(o.side);
  if (o.style === 'xray') setRadio(true);
  if (o.style === 'seethrough' && !state.xray) { state.xray = true; applyVisibility(); }
  if (o.injury) {
    const c = COMMON.find((x) => x.key === o.injury && x.limb === LIMB);
    if (!c) problems.push(`There is no injury called "${o.injury}" on this page.`);
    else {
      if (o.replace) { injuries.set([]); state.focusInj = null; state.lastQuick = null; setBefore(false, { quiet: true }); }
      applyCommon(c, { quiet: true });
    }
  }
  const i = lastInjuryIndex();
  if (i >= 0) {
    const inj = injuries.list[i];
    if (o.severity != null && hasSeverity(inj.type)) setSev(i, o.severity);
    if (o.treatment) {
      if (!injuryTypesFor(inj.id).some((t) => t.treatment && t.type === o.treatment)) problems.push('That treatment cannot be shown on this injury.');
      else if (!injuries.list.some((x) => x.id === inj.id && x.type === o.treatment)) setTreatment(i, o.treatment, { quiet: true });
    }
  } else if (o.severity != null || o.treatment) problems.push('Severity and treatment need an injury= as well.');
  if (o.show) setBefore(o.show === 'before', { quiet: true });
  if (o.view && !o.injury) setView(o.view);
  renderInjuryList();
  // in the patient view, "My clinician's view" goes back to this (after the camera has flown in)
  if (PATIENT && injuries.list.length) setTimeout(() => { clinicianSnap = getSnap(); }, 1800);
  if (o.fromHost) { if (problems.length) throw new Error(problems.join(' ')); return true; }
  for (const m of problems) { console.warn(`[embed] ${m}`); embedPost('error', { message: m }); }
  return !problems.length;
}
// what is on screen, for the host page (no personal data: there is none in the app)
function embedState() {
  const list = injuries ? injuries.list : [], fi = injuries ? lastInjuryIndex() : -1;
  return {
    part: LIMB, side: state.side, mode: state.mode, audience: PATIENT ? 'patient' : 'clinician', show: injuries && injuries.hideTx ? 'before' : 'after',
    injuries: list.filter((j) => !isTreatment(j.type)).map((j) => {
      const tx = list.find((x) => x.id === j.id && isTreatment(x.type));
      return { injury: j.k || null, structure: j.id, title: injurySentence(j).title, severity: hasSeverity(j.type) ? sevWord(sevOf(j)).toLowerCase() : null, severityValue: hasSeverity(j.type) ? sevOf(j) : null, treatment: tx ? TX_NAME[tx.type] : null };
    }),
    treatmentsAvailable: fi >= 0 ? injuryTypesFor(list[fi].id).filter((t) => t.treatment).map((t) => TX_NAME[t.type]) : [],
  };
}

function wireInjuryUI() {
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  const sel = $('#inj-picker');
  sel.addEventListener('change', () => { if (sel.value) { const id = sel.value; chooseInjTarget(id); if (!bestView(id)) { state.selected = id; zoomStructure(0); state.selected = null; } } });
  // common injuries: one tap picks the structure, the injury and a view that shows it
  const mine = COMMON.filter((c) => c.limb === LIMB);
  $('#inj-common').innerHTML = mine.length ? `<h3>Common injuries</h3><div class="chips">${mine.map((c) => `<button data-common="${c.key}">${esc(c.label)}</button>`).join('')}</div><h3 class="or">Or choose the structure yourself</h3>` : '';
  $('#inj-common').querySelectorAll('[data-common]').forEach((b) => b.addEventListener('click', () => applyCommon(COMMON.find((c) => c.key === b.dataset.common))));
  $('#inj-move').addEventListener('click', () => {
    const i = state.lastQuick; if (i == null || !injuries.list[i]) return;
    const inj = injuries.list[i]; recordInj(); injuries.remove(i); state.lastQuick = null; renderInjuryList();
    state.injType = inj.type;
    $('#inj-tap-msg').textContent = `Tap the spot on the ${STRUCTURES[inj.id].short} where the ${typeInfo(injuryKind(inj.id), inj.type).label.replace(/^(?!Grade)./, (c) => c.toLowerCase())} should go.`;
    setStep(3);
  });
  const zoomT = (f) => { state.selected = state.injTarget; zoomStructure(f); state.selected = null; };
  $('#inj-zoom-in').addEventListener('click', () => zoomT(0.7));
  $('#inj-zoom-out').addEventListener('click', () => zoomT(1.4));
  $('#inj-zoom-reset').addEventListener('click', () => zoomT(0));
  $('#inj-change').addEventListener('click', () => setStep(1));
  $('#inj-cancel').addEventListener('click', () => setStep(2));
  const forget = () => { state.lastQuick = null; $('#inj-move').hidden = true; };
  $('#inj-clear').classList.remove('danger'); $('#inj-clear').classList.add('quiet');
  $('#inj-cancel').textContent = 'Cancel';
  $('#inj-clear').addEventListener('click', () => { if (!injuries.list.length) return; recordInj(); injuries.clear(); forget(); renderInjuryList(); toast('Cleared. Tap Undo to bring the injuries back.'); });
  mountInjHist();
}

let lastTap = { t: 0 };
function toggleIsolate(on) {
  state.isolate = on ?? !state.isolate; state.glass = true; $('#isolate').setAttribute('aria-pressed', String(state.isolate)); applyVisibility();
  if (state.isolate) zoomStructure(0);
}

// ---------- spread apart ----------
// which structures move, and where to (cm at full spread)
const SPREAD = CFG.spread;
function applySpread() {
  for (const [id, off] of Object.entries(SPREAD)) if (meshes[id]) {
    const o = new THREE.Vector3(off[0], off[1], off[2]).multiplyScalar(state.spread);
    if (pose) pose.setSpread(meshes[id], o); else meshes[id].position.copy(o);
  }
  applyVisibility();
}

// ---------- labels with leader lines ----------
const labelAnchors = {};
function computeLabelAnchors() {
  for (const [id, mesh] of Object.entries(meshes)) {
    if (id === 'skin') continue;
    const c = focusCenter(id).clone();
    const res = mesh.geometry.boundsTree.closestPointToPoint(c);
    labelAnchors[id] = res.point.clone();
  }
}
function buildLabels() {
  const layer = $('#labels-layer');
  layer.innerHTML = Object.keys(labelAnchors).map((id) => `<div class="lbl" data-id="${id}">${STRUCTURES[id].name.replace(/ \(.*\)$/, '')}</div>`).join('');
  layer.querySelectorAll('.lbl').forEach((el) => el.addEventListener('click', () => { if (state.mode === 'explore') { select(el.dataset.id); zoomStructure(0); } }));
}
const _lp = new THREE.Vector3(), _ln = new THREE.Vector3();
function updateLabels() {
  const layer = $('#labels-layer'), svg = $('#leaders');
  if (!state.labels) { if (layer.childElementCount) { layer.style.display = 'none'; svg.innerHTML = ''; } return; }
  layer.style.display = '';
  const w = canvas.clientWidth, h = canvas.clientHeight, cx = w / 2;
  const top = $('.modes').getBoundingClientRect().bottom + 12, bottom = $('.toolbar').getBoundingClientRect().top - 12;
  const items = [];
  const camDist = camera.position.distanceTo(controls.target);
  for (const el of layer.children) {
    const id = el.dataset.id, mesh = meshes[id];
    const show = mesh.visible && (!mesh.userData.faded || id === state.selected) && (!state.selected || state.isolate ? true : true);
    if (!show) { el.style.display = 'none'; continue; }
    if (pose) pose.toWorld(mesh, labelAnchors[id], _lp); else _lp.copy(labelAnchors[id]).add(mesh.position);
    if (fadeAt(_lp) < 0.6 || !inJoint(_lp) || _lp.distanceTo(controls.target) > camDist * 0.32) { el.style.display = 'none'; continue; }
    _ln.copy(_lp).project(camera);
    if (_ln.z > 1) { el.style.display = 'none'; continue; }
    const x = (_ln.x * 0.5 + 0.5) * w, y = (-_ln.y * 0.5 + 0.5) * h;
    items.push({ el, id, x, y, left: x < cx });
  }
  const lines = [];
  const colX = { true: Math.max(12, cx - Math.min(w * 0.36, 330)), false: Math.min(w - 12, cx + Math.min(w * 0.36, 330)) };
  for (const side of [true, false]) {
    const col = items.filter((i) => i.left === side).sort((a, b) => a.y - b.y);
    let prev = top - 24;
    for (const it of col) { it.ly = Math.max(it.y, prev + 24); prev = it.ly; }
    // push up from the bottom if we overflowed
    let next = bottom + 24;
    for (let k = col.length - 1; k >= 0; k--) { col[k].ly = Math.min(col[k].ly, next - 24); next = col[k].ly; }
    for (const it of col) {
      it.el.style.display = '';
      it.el.classList.toggle('sel', it.id === state.selected);
      const lw = it.el.offsetWidth;
      const lx = THREE.MathUtils.clamp(side ? colX.true - lw : colX.false, 4, Math.max(4, w - lw - 4));
      it.el.style.left = `${lx}px`; it.el.style.top = `${it.ly}px`;
      lines.push(`<line x1="${it.x}" y1="${it.y}" x2="${side ? lx + lw : lx}" y2="${it.ly}"/><circle cx="${it.x}" cy="${it.y}" r="2.2"/>`);
    }
  }
  svg.innerHTML = lines.join('');
}

// ---------- orientation cube ----------
const _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4();
function updateCube() {
  // rotate the cube by the inverse camera rotation so its faces match the model
  _q.copy(camera.quaternion).invert();
  _m4.makeRotationFromQuaternion(_q);
  const e = _m4.elements;
  // left leg: the picture is mirrored, so show the mirrored rotation (S R S, still a rotation) with Inside and Outside swapped
  if (state.side === 'left') { e[1] = -e[1]; e[2] = -e[2]; e[4] = -e[4]; e[8] = -e[8]; }
  // CSS has Y down: flip Y components
  $('#cube').style.transform = `translateZ(-32px) matrix3d(${e[0]},${-e[1]},${e[2]},0,${-e[4]},${e[5]},${-e[6]},0,${e[8]},${-e[9]},${e[10]},0,0,0,0,1)`;
}

const fadeAt = (p) => fadeP(p.x, p.y, p.z);

// ---------- UI wiring ----------
// one search box: structures here, common injuries and structures on the other pages
function buildFind() {
  mountSearch($('#find'), $('#find-results'), { here: LIMB, onLocal(e) {
    if (e.kind === 'injury') { const c = COMMON.find((x) => x.key === e.key); if (c) { applyCommon(c); return true; } }
    if (e.kind === 'structure' && meshes[e.id]) { findStructure(e.id); return true; }
    return false;
  } });
}
function findStructure(id) {
  if (state.mode === 'injury' && !PATIENT && injuryKind(id)) { chooseInjTarget(id); bestView(id); return; }
  if (state.mode === 'injury') setMode('explore');
  select(id); zoomStructure(0);
}
function wireUI() {
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  $('#xray').addEventListener('click', () => { state.xray = !state.xray; applyVisibility(); });
  for (const b of document.querySelectorAll('.radio-btn')) b.addEventListener('click', () => setRadio(!state.radio));
  // X-ray view extras (v0.56): the "Tendons & ligaments" switch sits next to "X-ray view" and only shows while it is on;
  // a key on the picture says what the colours are and that a real X-ray does not show them
  $('#radio')?.insertAdjacentHTML('afterend', '<button id="xsoft" aria-pressed="true" class="toggle xsoft-btn" title="In the X-ray view, outline the tendons and ligaments over the bones (a real X-ray does not show them)">Tendons &amp; ligaments</button>');
  document.body.insertAdjacentHTML('beforeend', `<div id="xsoft-key" class="xsoft-key" role="note"><span><i class="k-lig"></i>Ligaments</span><span><i class="k-ten"></i>Tendons</span><span><i class="k-hurt"></i>Injured</span><small><span class="long">Drawn in to explain: a</span><span class="short">Not on a</span> real X-ray<span class="long"> does not show these</span>.</small><button class="xsoft-btn xsoft-off" aria-pressed="true" title="Hide the tendon and ligament outlines">Hide</button></div>`);
  for (const b of document.querySelectorAll('.xsoft-btn')) b.addEventListener('click', () => setSoft(!state.soft));
  $('#zoom-in').addEventListener('click', () => zoomStructure(0.7));
  $('#zoom-out').addEventListener('click', () => zoomStructure(1.4));
  $('#zoom-reset').addEventListener('click', () => zoomStructure(0));
  $('#reset').addEventListener('click', () => { if (PATIENT && clinicianSnap) { applySnap(clinicianSnap); toast("Back to your clinician's view"); return; } clearQuick(); select(null); resetView(); });
  if (PATIENT) { $('#reset').textContent = "My clinician's view"; $('#reset').title = 'Go back to the view your clinician sent'; }
  $('#pt-toggle').addEventListener('click', () => setPatientCard($('#injury').classList.contains('collapsed')));
  $('#info-close').addEventListener('click', () => select(null));
  $('#isolate').addEventListener('click', () => toggleIsolate());
  $('#show').addEventListener('click', () => { closePopovers(); openShow(); });
  $('#labels').addEventListener('click', () => setLabels(!state.labels));
  $('#pt-labels').addEventListener('click', () => setLabels(!state.labels));
  // Larger text: a button for patients next to Labels, and in the Display panel for everyone
  const big = document.createElement('button'); big.id = 'pt-big'; big.className = 'patient-only'; big.setAttribute('aria-pressed', 'false');
  big.setAttribute('aria-label', 'Larger text'); big.title = 'Larger text'; big.innerHTML = 'A<span class="big-a">A</span>';
  $('#pt-labels').after(big);
  const big2 = document.createElement('button'); big2.id = 'big-text'; big2.className = 'toggle'; big2.setAttribute('aria-pressed', 'false'); big2.textContent = 'Larger text';
  $('#labels').after(big2);
  const setBig = initBigText(big, () => { big2.setAttribute('aria-pressed', big.getAttribute('aria-pressed')); requestAnimationFrame(() => frameFreeArea()); });
  big2.addEventListener('click', () => setBig(big.getAttribute('aria-pressed') !== 'true'));
  $('#spread').addEventListener('input', (e) => { state.spread = Number(e.target.value); applySpread(); });
  document.querySelectorAll('#cube .face').forEach((f) => f.addEventListener('click', () => {
    const v = f.dataset.face;
    if (v === 'top') flyTo(controls.target.clone(), new THREE.Vector3(0.001, 1, 0.02), camera.position.distanceTo(controls.target));
    else if (v === 'bottom') flyTo(controls.target.clone(), new THREE.Vector3(0.001, -1, 0.02), camera.position.distanceTo(controls.target));
    else setView(v);
  }));
  document.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => { setSide(b.dataset.side); toast(`${b.dataset.side === 'left' ? 'Left' : 'Right'} ${CFG.part} (mirror image of the scanned right ${CFG.part})`); }));
  if (EMBED) { // inside a website: offer the full page in a new tab (keeps the current view and injuries)
    const a = document.createElement('a'); a.className = 'btnlink embed-only'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open full screen';
    a.addEventListener('click', async () => { const u = new URL(await shareLink()); u.searchParams.delete('embed'); a.href = u.toString(); });
    a.href = location.href; $('.modes').appendChild(a);
  }
  mountNav($('.modes'), LIMB); // Home and the body-part menu (hidden in the patient view)
  $('#version').textContent = `v${APP_VERSION}`;
  const reg = $('#region');
  reg.innerHTML = '<option value="">Go to…</option>' + Object.entries(REGIONS).map(([k, r]) => `<option value="${k}">${r.label}</option>`).join('');
  reg.addEventListener('change', () => goRegion(reg.value));
  if (modesty.enabled && !PATIENT) $('#display-panel .pop-row').appendChild(modestyButton(modesty));
  // Bone health meter: a button in the Display panel opens the meter card (for patients: only when the clinician set it)
  const bb = document.createElement('button'); bb.id = 'bone-btn'; bb.className = 'toggle'; bb.setAttribute('aria-pressed', 'false');
  bb.title = 'Slide from healthy bone to osteoporosis and see the bones change'; bb.textContent = 'Bone health…';
  $('#display-panel .pop-row').appendChild(bb);
  bb.addEventListener('click', () => { closePopovers(); bone.isOpen() ? bone.close() : bone.open(); syncBoneBtn(); });
  const pb = document.createElement('button'); pb.id = 'pt-bone'; pb.className = 'patient-only'; pb.hidden = true; pb.textContent = 'Bone';
  pb.title = 'Bone health'; $('#pt-labels').after(pb);
  pb.addEventListener('click', () => { bone.isOpen() ? bone.close() : bone.open(); syncBoneBtn(); });
  buildFind();
  wireInjuryUI();
  wireShareUI();
  mountFocus(); mountHeal(); mountPatientStory();
  // phones: the data credit folds behind a small button (it used to run into the toolbar); wider screens show it as before
  { const c = $('.credit'); if (c && !c.querySelector('.credit-btn')) {
    const body = document.createElement('span'); body.className = 'credit-body'; body.append(...c.childNodes);
    const b = document.createElement('button'); b.className = 'credit-btn'; b.textContent = 'ⓘ Credits'; b.setAttribute('aria-expanded', 'false');
    c.append(b, body); c.classList.add('folded');
    b.addEventListener('click', () => { const f = c.classList.toggle('folded'); b.setAttribute('aria-expanded', String(!f)); b.textContent = f ? 'ⓘ Credits' : 'Hide credits'; });
  } }
}

// ---------- share codes, image download, named cases ----------
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms); }
function openDialog(title, html) { $('#dlg-title').textContent = title; $('#dlg-body').innerHTML = html; $('#dlg').classList.remove('hidden'); }
function closeDialog() { $('#dlg').classList.add('hidden'); }
const getSnap = () => ({ ...snapshot({ state, camera, controls, injuries }), pp: modesty.enabled && modesty.shown ? 1 : undefined, bh: bone && bone.value() ? bone.value() : undefined, xr: state.radio ? 1 : undefined, sf: state.radio && !state.soft ? 0 : undefined, po: pose && pose.posed ? roundPose(pose.values) : undefined, rx: state.rxOp == null ? undefined : state.rxOp ? 1 : 0 });
const roundPose = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x)));
// Links made before v0.22 name a whole finger ("thumb_bones"); each finger bone is its own structure now, so an injury
// moves to the finger bone nearest its spot, and a hidden finger hides all of its bones.
const OLD_FINGER = /^(thumb|index|middle|ring|little)_bones$/;
const fingerPieces = (f) => ['proximal', 'middle', 'distal'].map((k) => `${f}_${k}`).filter((id) => meshes[id]);
function migrateInjury(j) {
  const m = OLD_FINGER.exec(j.id); if (!m || meshes[j.id]) return j;
  const p = new THREE.Vector3(...j.anchor.p); let best = null, bd = Infinity;
  for (const id of fingerPieces(m[1])) { const r = meshes[id].geometry.boundsTree.closestPointToPoint(p); if (r && r.distance < bd) { bd = r.distance; best = id; } }
  return best ? { ...j, id: best } : j;
}
function applySnap(sn) {
  anim = null;
  setSide(sn.sd ? 'left' : 'right');
  setMode(sn.m === 1 ? 'injury' : 'explore');
  state.peel = sn.p ?? 2;
  state.xray = !!sn.x;
  state.radio = !!sn.xr;
  state.soft = sn.sf !== 0;
  state.spread = sn.s || 0; $('#spread').value = String(state.spread); applySpread();
  setLabels(!!sn.l);
  setVessels(!!sn.ve);
  state.tissues = sn.t ? new Set(sn.t) : null; setJoint(sn.j || null, { fly: false });
  if (sn.c) { camera.position.set(sn.c[0], sn.c[1], sn.c[2]); controls.target.set(sn.c[3], sn.c[4], sn.c[5]); controls.update(); }
  stopStory(); injuries.hideTx = false;
  injuries.set(injuryList(sn).map(migrateInjury).filter((j) => meshes[j.id] && injuries.targets[j.id])); renderInjuryList(); resetInjHist();
  if (sn.m !== 1) select(sn.sel && meshes[sn.sel] ? sn.sel : null);
  state.hidden.clear(); for (const id of sn.h || []) { if (meshes[id]) state.hidden.add(id); else if (OLD_FINGER.test(id)) for (const q of fingerPieces(OLD_FINGER.exec(id)[1])) state.hidden.add(q); }
  state.quickHidden = [];
  modesty.shown = !!sn.pp; $('#private-parts')?.repaint();
  // joint positions from the Move panel (v0.38)
  if (sn.po && RIGS[LIMB]) { movePanel?.stopPlay(); ensurePose().set({ ...pose.defaults, ...sn.po }); movePanel?.sync(); } else if (pose) { movePanel?.stopPlay(); pose.reset(); movePanel?.sync(); }
  $('#move')?.classList.toggle('on', !!(pose && pose.posed));
  if (bone) { bone.set(sn.bh || 0); if (sn.bh && PATIENT) bone.open(); else if (!sn.bh) bone.close(); }
  state.rxOp = sn.rx == null ? null : !!sn.rx;
  applyVisibility();
}
// add ?name=1 to a link, before its #hash
function withParam(url, name) { const u = new URL(url); u.searchParams.set(name, '1'); return u.toString(); }
function iframeCode(src) { return `<iframe src="${src}" title="${CFG.title}" width="100%" height="640" style="border:0;border-radius:12px;max-width:1100px" allow="fullscreen; clipboard-write; web-share" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"></iframe>`; }
async function shareLink(snap = getSnap()) { return `${location.origin}${location.pathname}${PATIENT ? '?patient=1' : ''}#c=${await encode(snap)}`; }
async function openShare(snap = getSnap()) {
  closePopovers();
  if (xo?.hasPicture()) toast('The patient X-ray is not included: only the 3D model and the injuries you made are shared.', 4800);
  // links never show the private parts unless the clinician ticks the box (only offered when they are shown now)
  const asked = !!snap.pp, sn = { ...snap, pp: undefined };
  let url = await shareLink(sn), purl = withParam(url, 'patient');
  let copied = false; try { await navigator.clipboard.writeText(purl); copied = true; } catch { /* clipboard blocked: the box below still has it */ }
  openDialog('Share this view', `<h3 class="first">Send to your patient</h3>
    <p class="note">${copied ? '<b>Patient link copied.</b> ' : ''}View-only: your patient can turn, zoom and tap to read, and cannot change the injuries or leave this page by accident.
    Everything is inside the link itself; nothing is stored on a server and it holds no patient details.</p>
    ${asked ? '<label class="share-private"><input type="checkbox" id="share-pp"> Show the private parts in these links too (they are blurred unless you tick this)</label>' : ''}
    <div class="row"><input type="text" id="share-patient" readonly value="${esc(purl)}" aria-label="Patient link"><button data-copy="share-patient" class="primary">Copy</button></div>
    ${navigator.share ? '<button id="share-native" class="primary wide">Send to patient…</button>' : ''}
    <div class="qr-wrap"><div id="share-qr" class="qr">${qrSvg(purl)}</div><p class="note">In the clinic, your patient can scan this with their phone camera to open the patient link.</p></div>
    <h3>For you</h3>
    <p class="note">The same view, still editable. Keep it to carry on later, or save it under Cases (in the ⋯ menu).</p>
    <div class="row"><input type="text" id="share-url" readonly value="${esc(url)}" aria-label="Editable link"><button data-copy="share-url">Copy</button></div>
    <details class="site"><summary>Put it on a website</summary>
    <p class="note">Paste this code into a page of the clinic website. Use the second one for patients (view-only). For your clinic's name, logo and colour, open the <a href="./embed.html" target="_blank" rel="noopener">embed kit</a>.</p>
    <div class="row"><input type="text" id="share-embed" readonly value="${esc(iframeCode(withParam(url, 'embed')))}" aria-label="Embed code"><button data-copy="share-embed">Copy</button></div>
    <div class="row"><input type="text" id="share-embed-p" readonly value="${esc(iframeCode(withParam(withParam(url, 'embed'), 'patient')))}" aria-label="Embed code for patients"><button data-copy="share-embed-p">Copy</button></div></details>`);
  $('#share-pp')?.addEventListener('change', async (e) => {
    sn.pp = e.target.checked ? 1 : undefined;
    url = await shareLink(sn); purl = withParam(url, 'patient');
    $('#share-patient').value = purl; $('#share-url').value = url; $('#share-qr').innerHTML = qrSvg(purl);
    $('#share-embed').value = iframeCode(withParam(url, 'embed')); $('#share-embed-p').value = iframeCode(withParam(withParam(url, 'embed'), 'patient'));
    toast(e.target.checked ? 'These links now show the private parts' : 'These links blur the private parts');
  });
  $('#dlg-body').querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { const inp = $('#' + b.dataset.copy); try { await navigator.clipboard.writeText(inp.value); toast('Copied'); } catch { inp.select(); toast('Press Ctrl+C or Cmd+C to copy'); } }));
  $('#dlg-body').querySelectorAll('input[type="text"]').forEach((i) => i.addEventListener('focus', (e) => e.target.select()));
  $('#share-native')?.addEventListener('click', () => navigator.share({ title: CFG.title, url: purl }).catch(() => {}));
}
function wrapText(g, text, maxW) {
  const words = text.split(/\s+/), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}
async function saveImage() {
  if (xo?.hasPicture()) toast('The saved image shows the 3D model only, not the patient X-ray.', 4200);
  const out = composeImage();
  const blob = await new Promise((res) => out.toBlob(res, 'image/png'));
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `${CFG.part}-explainer-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Image saved to your downloads');
}
// the saved picture: the view with its numbered tags, the injury list beside it and a footer (also used in the printed handout)
function composeImage({ list: withList = true } = {}) {
  modesty.render(scene, camera);
  const w = canvas.width, h = canvas.height, k = w / canvas.clientWidth;
  const list = injuries ? injuries.list : [];
  const side = list.length && withList ? Math.round(340 * k) : 0, foot = Math.round(58 * k);
  const out = document.createElement('canvas'); out.width = w + side; out.height = h + foot;
  const g = out.getContext('2d');
  g.fillStyle = '#0b0f14'; g.fillRect(0, 0, out.width, out.height);
  g.drawImage(canvas, 0, 0);
  // labels and leader lines, as on screen
  if (state.labels) {
    g.strokeStyle = 'rgba(233,238,244,0.7)'; g.fillStyle = 'rgba(233,238,244,0.9)'; g.lineWidth = 1 * k;
    for (const l of $('#leaders').querySelectorAll('line')) { g.beginPath(); g.moveTo(+l.getAttribute('x1') * k, +l.getAttribute('y1') * k); g.lineTo(+l.getAttribute('x2') * k, +l.getAttribute('y2') * k); g.stroke(); }
    g.font = `600 ${12 * k}px system-ui, sans-serif`; g.textBaseline = 'middle';
    for (const el of $('#labels-layer').children) {
      if (el.style.display === 'none') continue;
      const x = el.offsetLeft * k, y = el.offsetTop * k, bw = el.offsetWidth * k, bh = el.offsetHeight * k;
      g.fillStyle = 'rgba(11,15,20,0.78)'; g.beginPath(); g.roundRect(x, y, bw, bh, 6 * k); g.fill();
      g.fillStyle = '#e9eef4'; g.fillText(el.textContent, x + 6 * k, y + bh / 2);
    }
  }
  // numbered injury tags
  const v = new THREE.Vector3();
  list.forEach((inj, i) => {
    v.copy(injuries.tagPoint(inj)).addScaledVector(new THREE.Vector3().fromArray(inj.anchor.n), 0.35).project(camera);
    if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h, r = 11 * k;
    g.fillStyle = '#e5484d'; g.strokeStyle = '#fff'; g.lineWidth = 2 * k; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = `700 ${12 * k}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x, y + 0.5 * k); g.textAlign = 'left';
  });
  // injury list on the right
  if (side) {
    let y = 28 * k; const x0 = w + 18 * k, maxW = side - 34 * k;
    g.fillStyle = '#9aa7b6'; g.font = `700 ${12 * k}px system-ui, sans-serif`; g.textBaseline = 'alphabetic'; g.fillText('INJURIES SHOWN', x0, y); y += 22 * k;
    list.forEach((inj, i) => {
      const s = injurySentence(inj);
      g.fillStyle = '#e5484d'; g.beginPath(); g.arc(x0 + 9 * k, y - 4 * k, 9 * k, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = `700 ${11 * k}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(String(i + 1), x0 + 9 * k, y); g.textAlign = 'left';
      g.font = `700 ${13 * k}px system-ui, sans-serif`; g.fillStyle = '#e9eef4';
      const sv = hasSeverity(inj.type) && (Number.isFinite(inj.sv) || inj.type === T.DRAWN) ? ` (${sevWord(sevOf(inj)).toLowerCase()})` : '';
      for (const ln of wrapText(g, s.title + sv + '.', maxW - 26 * k)) { g.fillText(ln, x0 + 26 * k, y); y += 17 * k; }
      g.font = `${13 * k}px system-ui, sans-serif`; g.fillStyle = '#c9d2dc';
      for (const ln of wrapText(g, s.text, maxW - 26 * k)) { g.fillText(ln, x0 + 26 * k, y); y += 17 * k; }
      y += 12 * k;
    });
  }
  // footer: what it is, the disclaimer and the credit
  g.fillStyle = '#e9eef4'; g.font = `700 ${13 * k}px system-ui, sans-serif`; g.textBaseline = 'alphabetic';
  g.fillText(`${CFG.title} v${APP_VERSION} · ${state.side} ${CFG.part} · ${new Date().toLocaleDateString()}`, 16 * k, h + 22 * k);
  g.fillStyle = '#ff8a8e'; const dis = 'Educational illustration, not for diagnosis.'; g.fillText(dis, out.width - 16 * k - g.measureText(dis).width, h + 22 * k);
  g.fillStyle = '#9aa7b6'; g.font = `${11 * k}px system-ui, sans-serif`;
  g.fillText(`Anatomy: BodyParts3D, © The Database Center for Life Science, CC BY 4.0 (modified). ${CFG.modelledNote}${CFG.preview ? ' Preview, pending doctor review.' : ''}`, 16 * k, h + 42 * k);
  return out;
}
function openCases() {
  const list = listCases();
  const n = injuries ? injuries.list.length : 0;
  openDialog('Cases', `<p class="note">Save this view and its ${n} ${n === 1 ? 'injury' : 'injuries'} under a name. Cases stay on this device only.
    Use a short label such as "ACL tear, side view", not a patient's name.</p>
    <div class="row"><input type="text" id="case-name" maxlength="60" placeholder="Name this case" aria-label="Case name"><button id="case-save">Save</button></div>
    ${list.length ? '' : '<p class="note">No saved cases yet.</p>'}
    <ul class="cases">${list.map((c, i) => `<li data-i="${i}"><span class="nm">${esc(c.name)}<small>${esc(new Date(c.at).toLocaleString())} · ${(c.snap.i || []).length} injuries</small></span>
      <button data-act="open">Open</button><button data-act="share">Share</button><button data-act="ren" aria-label="Rename ${esc(c.name)}">Rename</button><button data-act="del" aria-label="Delete ${esc(c.name)}">×</button></li>`).join('')}</ul>`);
  const name = $('#case-name');
  const doSave = () => {
    const nm = name.value.trim(); if (!nm) { name.focus(); return; }
    const exists = list.some((c) => c.name === nm);
    if (exists && name.dataset.confirm !== nm) { name.dataset.confirm = nm; toast(`"${nm}" exists. Press Save again to replace it.`); return; }
    if (saveCase(nm, getSnap())) { toast(`Saved "${nm}"`); openCases(); } else toast('This browser is blocking storage, so cases cannot be saved here. Use Share instead.', 4500);
  };
  $('#case-save').addEventListener('click', doSave);
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
  $('#dlg-body').querySelectorAll('.cases button').forEach((b) => b.addEventListener('click', () => {
    const li = b.closest('li'), c = list[Number(li.dataset.i)];
    if (b.dataset.act === 'open') { applySnap(c.snap); closeDialog(); toast(`Opened "${c.name}"`); }
    if (b.dataset.act === 'share') openShare(c.snap);
    if (b.dataset.act === 'del') { if (b.dataset.sure) { deleteCase(c.name); openCases(); } else { b.dataset.sure = '1'; b.textContent = 'Delete?'; b.classList.add('danger'); } }
    if (b.dataset.act === 'ren') {
      const nm = li.querySelector('.nm'); nm.innerHTML = `<input type="text" maxlength="60" value="${esc(c.name)}" aria-label="New name">`;
      const inp = nm.querySelector('input'); inp.focus(); inp.select();
      b.textContent = 'OK'; b.dataset.act = 'ren-ok';
      const ok = () => { const to = inp.value.trim(); if (to && to !== c.name && !renameCase(c.name, to)) { toast('That name is taken'); return; } openCases(); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      b.addEventListener('click', ok, { once: true });
    }
  }));
}
function wireShareUI() {
  $('#share').addEventListener('click', () => openShare());
  $('#snap').addEventListener('click', () => saveImage());
  $('#cases').addEventListener('click', () => openCases());
  $('#dlg-close').addEventListener('click', closeDialog);
  // Display panel and the ⋯ menu: one open at a time
  const pop = (btn, el) => btn.addEventListener('click', (e) => { e.stopPropagation(); const open = el.classList.contains('hidden'); closePopovers(); if (open) { if (el.id === 'overflow-menu') { const r = btn.getBoundingClientRect(); el.style.left = `${Math.max(16, Math.min(r.right - 170, innerWidth - 186))}px`; } el.classList.remove('hidden'); btn.setAttribute('aria-expanded', 'true'); if (el.id === 'display-panel') closeDialog(); } });
  pop($('#display'), $('#display-panel')); pop($('#overflow'), $('#overflow-menu'));
  $('#display-close').addEventListener('click', closePopovers);
  $('#overflow-menu').addEventListener('click', () => closePopovers());
  document.addEventListener('pointerdown', (e) => { if (!$('#overflow-menu').classList.contains('hidden') && !e.target.closest('#overflow-menu, #overflow')) closePopovers(); });
}
function closePopovers() {
  movePanel?.close();
  for (const [b, el] of [['#display', '#display-panel'], ['#overflow', '#overflow-menu']]) { $(el).classList.add('hidden'); $(b).setAttribute('aria-expanded', 'false'); }
}
function setLabels(on) { state.labels = on; for (const b of ['#labels', '#pt-labels']) $(b).setAttribute('aria-pressed', String(on)); }
let clinicianSnap = null;
// patient view: the injury card folds down to one line so the model stays visible
function setPatientCard(open) {
  $('#injury').classList.toggle('collapsed', !open);
  $('#pt-toggle').textContent = open ? 'Hide' : 'Read';
  $('#pt-toggle').setAttribute('aria-expanded', String(open));
  frameFreeArea();
}
async function openFromHash() {
  const m = location.hash.match(/^#c=([A-Za-z0-9_-]+)/); if (!m) return;
  try { const sn = await decode(m[1]); if (PATIENT) clinicianSnap = sn; applySnap(sn); if (PATIENT && injuries.list.length && !openFromHash.played) { openFromHash.played = true; setTimeout(playStory, 600); } toast(PATIENT ? 'Your clinician sent you this view' : 'Opened a shared view'); } catch { toast('This share link could not be opened. It may be cut short.', 4500); }
}
window.addEventListener('hashchange', openFromHash);

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // keep the knee framed on narrow (portrait) screens
  camera.fov = w / h < 0.8 ? 42 : 30;
  frameFreeArea();
}
// Shift the rendered image so the knee sits in the middle of the area not covered by panels.
function frameFreeArea() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  document.documentElement.style.setProperty('--tbh', `${$('.toolbar').offsetHeight}px`);
  const top = $('.modes').getBoundingClientRect().bottom + 8;
  const info = state.mode === 'injury' ? $('#injury') : $('#info');
  const phone = w <= 760;
  let bottom = $('.toolbar').getBoundingClientRect().top - 8;
  if (phone && !info.classList.contains('hidden')) bottom = info.getBoundingClientRect().top - 8;
  const bc = $('#bone-card'); if (phone && bc && !bc.classList.contains('hidden')) bottom = Math.min(bottom, bc.getBoundingClientRect().top - 8);
  // exercise player: below the model on a phone, beside it on wider screens
  const ep = $('#ex-player'); let sx = 0;
  if (ep && !ep.hidden) { const r = ep.getBoundingClientRect(); if (phone) bottom = Math.min(bottom, r.top - 8); else sx = (w - r.left) / 2; }
  const shift = phone ? (h / 2 - (top + bottom) / 2) : 0;
  camera.setViewOffset(w, h, sx, shift, w, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------- bone health meter ----------
// Every bone gets the shared porous/pale shader; at the severe end a few vertebrae (spine page) collapse into wedges.
let bone = null;
const wedges = [];
function setupBoneHealth() {
  for (const mesh of Object.values(meshes)) if (mesh.userData.info.kind === 'bone') patchBoneHealth(mesh.material);
  // X-ray view: every structure's material learns to draw itself as a radiograph (switched by one shared uniform)
  for (const mesh of Object.values(meshes)) {
    const k = mesh.userData.info.kind, m = mesh.material;
    if (m && m.isMeshStandardMaterial) patchXray(m, mesh.userData.id === 'teeth' || /tooth|teeth/.test(mesh.userData.id) ? 0.2 : XRAY_DENSITY[k] ?? 0.012, k === 'bone' ? BONE_LOSS : null, SOFT_KINDS[k] || 0);
  }
  // spine page: T7, T11, T12 and L1 collapse at the front; their discs follow
  const ids = Object.keys(WEDGES).filter((id) => meshes[id]);
  if (ids.length) {
    const centre = (id) => { const g = meshes[id].geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox.getCenter(new THREE.Vector3()); };
    const disc = (a, b) => meshes[`disc_${a}_${b}`];
    const one = [1, 1, 1];
    const verts = ids.map((id) => {
      const k = SPINE_ORDER.indexOf(id), up = centre(SPINE_ORDER[k - 1]).sub(centre(SPINE_ORDER[k + 1]));
      const attr = meshes[id].geometry.attributes.position;
      return { arr: attr.array, start: 0, count: attr.count, s: one, cm: 1, amount: WEDGES[id], up: up.toArray(), mesh: meshes[id] };
    });
    const discMap = new Map();
    ids.forEach((id, v) => {
      const k = SPINE_ORDER.indexOf(id);
      for (const [m, side] of [[disc(SPINE_ORDER[k - 1], id), 1], [disc(id, SPINE_ORDER[k + 1]), -1]]) {
        if (!m) continue;
        if (!discMap.has(m)) { const attr = m.geometry.attributes.position; discMap.set(m, { arr: attr.array, start: 0, count: attr.count, s: one, refs: [], mesh: m }); }
        discMap.get(m).refs.push({ v, side });
      }
    });
    const apply = makeCollapse({ verts, discs: [...discMap.values()] });
    wedges.push({ apply, k: 0, meshes: [...verts.map((x) => x.mesh), ...[...discMap.keys()]], marked: verts.map((x) => x.mesh) });
  }
  bone = mountBoneHealth({ side: 'left', onChange: applyBone, spine: wedges.length > 0,
    note: wedges.length ? '' : 'Collapsed vertebrae are shown on the Spine page and in the Whole body.' });
  bone.onClose(() => { syncBoneBtn(); frameFreeArea(); });
}
function applyBone(v) {
  BONE_LOSS.value = v / 100;
  const k = wedgeAmount(v);
  for (const w of wedges) {
    if (Math.abs(w.k - k) < 1e-4) continue;
    w.k = k; w.apply(k);
    for (const m of w.meshes) { const g = m.geometry; g.attributes.position.needsUpdate = true; g.computeBoundingSphere(); g.boundingBox = null; g.boundsTree?.refit(); }
    for (const m of w.marked) m.material.userData.boneHealth.uBHMark.value = k;
  }
  syncBoneBtn();
}
function syncBoneBtn() {
  if (!bone) return;
  const b = $('#bone-btn'), pb = $('#pt-bone'), v = bone.value();
  if (b) { b.textContent = v ? `${bone.label()}…` : 'Bone health…'; b.setAttribute('aria-pressed', String(bone.isOpen())); }
  if (pb) { pb.hidden = !v; pb.setAttribute('aria-pressed', String(bone.isOpen())); }
  frameFreeArea();
}

// ---------- patient X-ray overlay (v0.44) ----------
// Clinician only. The picture stays in this tab (see xray-overlay.js); share links, cases and saved images never include it.
let xo = null;
// waiting for the bone to trace on: the step-1 list makes way for the X-ray (on a phone it would cover it)
function setTraceNext(on) {
  state.traceNext = !!on; document.body.classList.toggle('xo-trace-next', state.traceNext);
  const lead = $('#inj-step1 .lead'); if (!lead) return;
  lead.dataset.t0 ??= lead.textContent;
  lead.textContent = state.traceNext ? 'Tap the broken bone under the X-ray, then drag along the break.' : lead.dataset.t0;
}
function traceFromXray() {
  if (state.mode !== 'injury') setMode('injury');
  if (state.draw) { toast('Drag along the break you see on the X-ray.', 3000); return; }
  if (state.injTarget && injuryTypesFor(state.injTarget).some((t) => t.type === T.DRAWN)) { state.injType = T.DRAWN; startDraw(state.injTarget); return; }
  setTraceNext(true); setStep(1);
  toast('Tap the broken bone under the X-ray, then drag along the break.', 4200);
}
function mountXray() {
  if (PATIENT || xo) return;
  xo = mountXrayOverlay({
    camera, toast,
    getRadio: () => state.radio, setRadio,
    onTrace: traceFromXray,
    onChange: () => { if (!xo?.isOpen() && state.traceNext) setTraceNext(false); const b = $('#xo-open'); if (b) b.setAttribute('aria-pressed', String(!!xo?.isOpen())); const xb = $('#inj-draw-xray'); if (xb) xb.hidden = !!xo?.hasPicture(); },
    getTrace: () => {
      if (!drawing()) return null;
      const d = state.draw, out = d.strokes.map((s) => s.map((q) => q.w));
      if (d.cur && d.cur.length > 1) { out.push(d.cur.map((q) => q.w)); out.live = true; }
      return out;
    },
  });
  const row = document.querySelector('#display-panel .pop-row');
  if (row && !$('#xo-open')) {
    const b = document.createElement('button'); b.id = 'xo-open'; b.className = 'toggle'; b.setAttribute('aria-pressed', 'false');
    b.title = "Lay a patient's X-ray over the model and trace the break (stays on this device)"; b.textContent = 'Patient X-ray…';
    b.addEventListener('click', () => { closePopovers(); if (xo.isOpen()) xo.close(); else xo.open(); });
    row.appendChild(b);
  }
}

// fps counter (shown with ?fps)
const fpsEl = $('#fps'); let frames = 0, fpsT = performance.now();
if (new URLSearchParams(location.search).has('fps')) fpsEl.hidden = false;

function loop(now) {
  stepAnim(now);
  controls.update();
  updateTags();
  updateLabels();
  updateCube();
  if (painOverlay) painOverlay.update();
  if (injuries) injuries.syncExtras();
  if (injuries && (state.radio || injuries.extraGroup.userData.xr)) { // implants, casts, fragments drawn by the injury layer
    for (const c of injuries.extraGroup.children) { const m = c.material; if (!m || !m.isMeshStandardMaterial) continue; patchXray(m, extraDensity(m, injuries)); if (m === injuries.fiberMat) m.userData.xray.uXHi.value = 1; setXrayState(m, state.radio); }
    injuries.extraGroup.userData.xr = state.radio;
  }
  markInjuredSoft();
  modesty.render(scene, camera);
  xo?.frame();
  frames++;
  if (now - fpsT > 1000) { fpsEl.textContent = `${Math.round((frames * 1000) / (now - fpsT))} fps`; frames = 0; fpsT = now; }
  requestAnimationFrame(loop);
}

(async function start() {
  wireUI();
  resize();
  camera.position.copy(HOME_TARGET).add(HOME_DIR.clone().normalize().multiplyScalar(HOME_DIST));
  controls.target.copy(HOME_TARGET);
  const t0 = performance.now();
  await loadAnatomy();
  injuries = new InjuryManager(scene, meshes);
  injuries.healOf = (inj) => (Number.isFinite(inj.hw) ? healState(healPlan(inj), inj.hw, inj.hc) : null);
  wirePose();
  wireExercises();
  setupBoneHealth();
  computeLabelAnchors(); buildLabels();
  $('#inj-picker').innerHTML = '<option value="">Choose a structure…</option>' + groupedInjuryOptions();
  applyVisibility();
  mountXray();
  // test hooks
  window.__knee = { get xo() { return xo; }, get exPlayer() { return exPlayer; }, applyVisibility, ensurePose, get pose() { return pose; }, modesty, meshes, setJoint, setTissues, openShow, getSnap, applySnap, shareLink, saveImage, openCases, openShare, goRegion, REGIONS, setVessels, injuries, state, setMode, chooseInjTarget, renderInjuryList, THREE, camera, controls, flyTo, VIEWS, setView,
    look(i, dist = 9, dir) { const inj = injuries.list[i]; const p = injuries.tagPoint(inj); const n = dir ? new THREE.Vector3(...dir).normalize() : new THREE.Vector3().fromArray(inj.anchor.n);
      anim = null; controls.target.copy(p); camera.position.copy(p).addScaledVector(n, dist); controls.update(); },
    addAt(id, type, frac, side = 0) { // frac along a swept structure, or [x,y,z] near a bone
      const m = meshes[id]; let p;
      if (Array.isArray(frac)) p = new THREE.Vector3(...frac);
      else { const rings = m.geometry.userData.rings; const r = rings[Math.round(frac * (rings.length - 1))]; p = r.center.clone(); if (side) p.addScaledVector(r.side, side); }
      const inj = injuries.add(id, type, injuries.anchorFor(id, p), 0.37); renderInjuryList(); return inj; } };
  // test hooks for screenshots
  const qs = new URLSearchParams(location.search);
  setSide(qs.get('side') === 'left' ? 'left' : 'right');
  if (qs.get('vessels') === '0') setVessels(false);
  if (qs.has('hide')) { for (const k of qs.get('hide').split(',')) for (const id of Object.keys(meshes)) if (id === k || STRUCTURES[id].kind === k) state.hidden.add(id); applyVisibility(); }
  if (qs.has('tissues')) setTissues(qs.get('tissues').split(','));
  if (qs.has('joint')) setJoint(qs.get('joint'), { fly: !qs.has('cam') });
  if (qs.has('peel')) { state.peel = Number(qs.get('peel')); applyVisibility(); }
  if (qs.has('xray')) { state.xray = true; applyVisibility(); }
  if (qs.has('radio')) setRadio(true);
  if (qs.has('soft')) setSoft(qs.get('soft') !== '0');
  if (qs.has('labels')) { state.labels = true; }
  if (qs.has('spread')) { state.spread = Number(qs.get('spread')); $('#spread').value = qs.get('spread'); applySpread(); }
  if (qs.has('region')) { const r = REGIONS[qs.get('region')]; controls.target.set(...r.target); camera.position.copy(controls.target).add(new THREE.Vector3(...r.dir).normalize().multiplyScalar(r.dist)); $('#region').value = qs.get('region'); }
  if (qs.has('view')) { const v = VIEWS[qs.get('view')]; const d = camera.position.distanceTo(controls.target); camera.position.copy(controls.target).add(v.clone().normalize().multiplyScalar(d)); }
  if (qs.has('cam')) { // test hook: cam=dx,dy,dz,dist[,tx,ty,tz]
    const [x, y, z, d, tx, ty, tz] = qs.get('cam').split(',').map(Number);
    if (tx !== undefined) controls.target.set(tx, ty, tz);
    camera.position.copy(controls.target).add(new THREE.Vector3(x, y, z).normalize().multiplyScalar(d || HOME_DIST));
  }
  if (qs.has('sel')) { select(qs.get('sel')); if (qs.has('iso')) toggleIsolate(true); if (qs.has('zoom')) { anim = null; const c = focusCenter(state.selected); const d = camera.position.clone().sub(controls.target).normalize(); camera.position.copy(c).add(d.multiplyScalar(focusRadius(state.selected) * 5 + 9)); controls.target.copy(c); } }
  if (qs.has('bone')) { bone.set(Number(qs.get('bone'))); bone.open(); syncBoneBtn(); }
  await openFromHash();
  // a patient's pain map opened here from pain.html (#pm=): the marks on the skin, with nearby conditions to pick from
  if (!PATIENT) painOverlay = await mountPainOverlay({ scene, camera, meshes, LIMB, COMMON, spotOn, applyCommon, flyTo, setMode, toast, canvas, center: CFG.home.target });
  if (window.__knee) window.__knee.pain = painOverlay;
  // links from the home page and the search box on other pages: ?pick=<common injury>, ?find=<structure>
  // embed kit (v0.43): ?injury= (same as pick=), severity=, treatment=, show=before|after, style=xray|see-through
  const deep = linkOptions(qs);
  if (deep.injury || deep.severity != null || deep.treatment || deep.show || deep.style) applyDeepLink(deep);
  if (qs.has('find') && meshes[qs.get('find')]) findStructure(qs.get('find'));
  // ?ex=<exercise>: play a home exercise on this model (links from recovery plans on other pages)
  if (qs.has('ex') && exPlayer) setTimeout(() => exPlayer.start(qs.get('ex')), 400);
  if (DEEP_KEYS.some((k) => qs.has(k)) || qs.has('find')) { const u = new URL(location.href); for (const k of [...DEEP_KEYS, 'find']) u.searchParams.delete(k); history.replaceState(null, '', u); }
  mountChat({ extraContext: () => [
    LIMB === 'leg' || LIMB === 'hand' ? `Side shown: ${state.side === 'left' ? 'left' : 'right'}.` : '',
    `Mode: ${state.mode === 'injury' ? 'Injury (marking injuries)' : 'Explore'}.`,
    `Tissues shown: ${CHIP_ORDER.filter((k) => effectiveTissues().has(k)).map((k) => CHIP_NAME[k].toLowerCase()).join(', ') || 'none'}.${state.xray ? ' Bone is see-through.' : ''}${state.radio ? ' Shown as an X-ray-style picture.' : ''}`,
    bone.value() ? `Bone health meter: ${stageOf(bone.value()).name} (illustrative T-score about ${tScoreOf(bone.value()).toFixed(1)}).` : '',
    pose && pose.posed && movePanel ? `Position shown (Move panel): ${movePanel.describe()}.` : '',
  ] });
  $('#loading').classList.add('done');
  initEmbed({ name: LIMB, getState: embedState, commands: {
    show: (d) => applyDeepLink({ ...linkOptions(new URLSearchParams(Object.entries(d).filter(([, v]) => v != null && typeof v !== 'object').map(([k, v]) => [k, String(v)]))), replace: d.keep !== true, fromHost: true }),
    reset: () => { injuries.set([]); state.focusInj = null; state.lastQuick = null; setBefore(false, { quiet: true }); renderInjuryList(); clearQuick(); select(null); resetView(); },
  } });
  window.__ready = { loadMs: Math.round(performance.now() - t0) };
  requestAnimationFrame(loop);
})();
