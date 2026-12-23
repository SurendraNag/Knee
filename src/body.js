// Whole-body explorer: BodyParts3D (CC BY 4.0), one mesh per body system, loaded on demand.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';
import './style.css';
import { APP_VERSION } from './version.js';
import { initEmbed } from './embed.js';
import { pageOf, keepParams } from './catalog.js';
import { mountSearch, mountNav } from './search.js';
import { createModesty, modestyButton, REGIONS as PRIVATE } from './modesty.js';
import { tapStart, isTap, fingerPick, lockPageZoom } from './touch.js';
import { mountChat } from './chat.js';
import { skinUniforms, patchSkinning } from './body-rig.js';
import { flattenPrivate, GENITAL as NO_SHOW } from './private-off.js';
import { INFO as EX_INFO, PARTS, POSITIONS, KIT, LEVELS } from './exercise-info.js';
import { mountExerciseVideo } from './exercise-video.js';
import { mountBodyExercises } from './body-ex-mode.js';
import { BODY_ANIMS } from './body-exercises.js';
import { EXERCISES, PLANS } from './recovery.js';
import { BONE_LOSS, patchBoneHealth, mountBoneHealth, WEDGES, makeCollapse, wedgeAmount, stageOf, tScoreOf } from './bone-health.js';
lockPageZoom();

THREE.Mesh.prototype.raycast = acceleratedRaycast;
const $ = (s) => document.querySelector(s);
$('#version').textContent = 'v' + APP_VERSION;
const qs = new URLSearchParams(location.search);
// exercises.html (Suri, Dec 9: exercises on a page of their own) runs this same body, with an exercise list instead of the explorer tools
const EXPAGE = document.documentElement.dataset.page === 'exercises';
// Male (BodyParts3D as scanned) or female (the same parts fitted into a female body, with female organs)
const SEX = qs.get('sex') === 'female' ? 'female' : 'male';
const DIR = SEX === 'female' ? 'body-female/' : 'body/';
document.documentElement.dataset.sex = SEX;
document.title = EXPAGE ? 'Home exercises' : SEX === 'female' ? 'Body Explorer · Female' : 'Body Explorer · Male';
for (const b of document.querySelectorAll('[data-sex]')) {
  const on = b.dataset.sex === SEX; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  b.addEventListener('click', () => { if (on) return; const u = new URL(location.href); if (b.dataset.sex === 'female') u.searchParams.set('sex', 'female'); else u.searchParams.delete('sex'); location.href = u.toString(); });
}
if (SEX === 'female') $('#credit-in').innerHTML = 'Model: <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noopener">BodyParts3D</a> © The Database Center for Life Science, with female organs from the <a href="https://humanatlas.io" target="_blank" rel="noopener">Human Reference Atlas</a> (HuBMAP) via <a href="https://github.com/MervinR07/open-anatomy-3d" target="_blank" rel="noopener">open-anatomy-3d</a>, all <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Pelvis, hip, knee, ankle and foot bones, joint cartilage, knee ligaments and the hip and leg muscles from the <a href="https://doi.org/10.56902/COB.vh.2022.0" target="_blank" rel="noopener">Visible Human Female</a> lower-limb models (Center for Orthopaedic Biomechanics, University of Denver; Andreassen et al., Sci Data 2023; CC BY 4.0), fitted to this body. Organ placement and skin adapted by this project; height, build and face are the reference body\'s. <b>Female body: preview, waiting for doctor review.</b>';

// ---------- Renderer ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.5, 3, 2.5); scene.add(key);
const rim = new THREE.DirectionalLight(0x9fc4ff, 0.7); rim.position.set(-2, 1.5, -2.5); scene.add(rim);
const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 50);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.09; controls.minDistance = 0.08; controls.maxDistance = 6;
const HOME_TARGET = new THREE.Vector3(0, 0.88, 0), HOME_DIST = 3.6;
const VIEWS = { front: [0, 0.05, 1], back: [0, 0.05, -1], left: [1, 0.05, 0], right: [-1, 0.05, 0] };
camera.position.copy(HOME_TARGET).add(new THREE.Vector3(0.25, 0.1, 1).normalize().multiplyScalar(HOME_DIST));
controls.target.copy(HOME_TARGET);
let videoFrame = null; // { w, h } while a video is set up or recorded: the picture has the video's own size
function resize() {
  if (videoFrame) {
    renderer.setPixelRatio(1); renderer.setSize(videoFrame.w, videoFrame.h, false); camera.aspect = videoFrame.w / videoFrame.h;
    camera.fov = videoFrame.w < videoFrame.h ? 44 : 32; camera.updateProjectionMatrix(); return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w < h ? 44 : 32; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- Private parts: blurred unless a clinician shows them ----------
const GENITAL = /penis|glans|testis|testicular|epididym|scrot|spermatic|pubic hair/i;
const modesty = createModesty(renderer, {
  region: SEX === 'female' ? PRIVATE.bodyFemale : PRIVATE.bodyMale,
  active: () => {
    if (ui.only && ui.selected) { const p = packs[ui.selected.pack].info.parts[ui.selected.i]; return ui.selected.pack === 'skin' || GENITAL.test(p.name); }
    return ['skin', ...(SEX === 'male' ? ['organs', 'arteries', 'veins'] : [])].some((id) => packs[id]?.mesh?.visible);
  },
});

// ---------- Camera flights ----------
let anim = null;
function flyTo(target, dir, dist) {
  const from = { p: camera.position.clone(), t: controls.target.clone() };
  const d = (dir ? new THREE.Vector3(...dir) : camera.position.clone().sub(controls.target)).normalize();
  const to = { t: target.clone(), p: target.clone().add(d.multiplyScalar(dist)) };
  anim = { from, to, t0: performance.now(), dur: 700 };
}
function stepAnim(now) {
  if (!anim) return;
  const k = Math.min(1, Math.max(0, (now - anim.t0) / anim.dur)), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  camera.position.lerpVectors(anim.from.p, anim.to.p, e); controls.target.lerpVectors(anim.from.t, anim.to.t, e);
  if (k >= 1) anim = null;
}
const REGIONS = {
  whole: [[0, 0.88, 0], [0.25, 0.1, 1], 3.6], head: [[0, 1.6, 0.0], [0.35, 0.1, 1], 0.75], neck: [[0, 1.47, 0], [0.4, 0.1, 1], 0.6],
  chest: [[0, 1.3, 0.02], [0.2, 0.1, 1], 1.0], abdomen: [[0, 1.08, 0.03], [0.2, 0.1, 1], 0.95], pelvis: [[0, 0.93, 0], [0.25, 0.15, 1], 0.95],
  shoulder: [[-0.17, 1.38, -0.02], [-0.6, 0.2, 1], 0.6], elbow: [[-0.22, 1.08, -0.02], [-0.5, 0.1, 1], 0.55], hand: [[-0.27, 0.8, 0.02], [-0.4, 0.1, 1], 0.45],
  knee: [[-0.085, 0.46, 0], [-0.2, 0.05, 1], 0.55], foot: [[-0.08, 0.06, 0.04], [-0.5, 0.35, 1], 0.5],
};
function goRegion(id) { const r = REGIONS[id]; if (r) flyTo(new THREE.Vector3(...r[0]), r[1], r[2]); }

// ---------- Systems ----------
const SYSTEM_INFO = {
  integumentary: ['Skin and hair', 'Part of the skin and hair, the body\'s outer protective covering.'],
  muscular: ['Muscle', 'A muscle. Muscles pull on bones through their tendons to move and steady the body.'],
  skeletal: ['Bone', 'Part of the skeleton, the frame of bones (and teeth and cartilage) that supports and protects the body.'],
  connective: ['Ligament or tendon', 'A tough band of connective tissue that ties structures together or carries a muscle\'s pull.'],
  nervous: ['Brain and nerves', 'Part of the nervous system, which carries signals between the brain, spinal cord and the body.'],
  arterial: ['Artery', 'An artery, carrying oxygen-rich blood away from the heart.'],
  venous: ['Vein', 'A vein, carrying blood back toward the heart.'],
  cardiac: ['Heart', 'Part of the heart, the muscular pump that drives blood around the body.'],
  respiratory: ['Breathing', 'Part of the respiratory system, which brings air in and out of the lungs.'],
  digestive: ['Digestion', 'Part of the digestive system, which breaks down food and absorbs it.'],
  urinary: ['Urinary', 'Part of the urinary system, which filters the blood and removes waste as urine.'],
  reproductive: ['Reproductive', 'Part of the reproductive system.'],
  endocrine: ['Glands', 'A gland that releases hormones into the blood.'],
  lymphatic: ['Lymphatic', 'Part of the lymphatic and immune system.'],
  sensory: ['Eyes and senses', 'Part of the eye or another sense organ.'],
};
const BASE_COLOR = {
  integumentary: 0xe0b49a, muscular: 0x9a3a33, skeletal: 0xe8dcc0, connective: 0xdfe6ea, nervous: 0xf0cf63, arterial: 0xc7302d,
  venous: 0x3e5fb6, cardiac: 0xa8302c, respiratory: 0xe8a5a6, digestive: 0xd78b72, urinary: 0xb5654d, reproductive: 0xd99a90,
  endocrine: 0xcf9a5a, lymphatic: 0x8fbf6a, sensory: 0xeeeeee,
};
function partColor(p) {
  const n = p.name.toLowerCase(), c = new THREE.Color(BASE_COLOR[p.system] ?? 0xcccccc);
  if (/cartilage|meniscus|disc\b|intervertebral/.test(n)) c.set(0xb8cddd);
  else if (/tooth|incisor|molar|canine|premolar/.test(n)) c.set(0xf4f1e6);
  else if (/gingiva/.test(n)) c.set(0xd9827c);
  else if (/brain|cerebr|gyrus|lobe|cerebell|pons|medulla|thalam|hippocamp|insula/.test(n) && p.system === 'nervous') c.set(0xe5b9b0);
  else if (/liver/.test(n)) c.set(0x8e3a2c);
  else if (/lung|bronch/.test(n)) c.set(0xe9a3a8);
  else if (/kidney/.test(n)) c.set(0x9b3f32);
  else if (/spleen/.test(n)) c.set(0x7c2f45);
  else if (/stomach|intestine|colon|duodenum|jejunum|ileum|cecum|rectum|esophag/.test(n)) c.set(0xdc9a85);
  else if (/hair|eyebrow/.test(n)) c.set(0x3b2a20);
  else if (/lip/.test(n)) c.set(0xc0716a);
  else if (/iris/.test(n)) c.set(0x5a7d9a);
  else if (/lens|cornea|vitreous|chamber/.test(n)) c.set(0xcfe6f2);
  else if (/tendon|aponeurosis/.test(n)) c.set(0xffb81c); // v0.56: tendons golden yellow, ligaments lemon yellow
  else if (/ligament/.test(n)) c.set(0xffd60a);
  else if (p.system === 'muscular') { // each muscle a slightly different shade, so neighbours stand apart (Suri, Dec 9)
    let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
    const k = 0.86 + ((h % 1000) / 1000) * 0.3, hs = (((h >> 10) % 100) / 100 - 0.5) * 0.03;
    c.offsetHSL(hs, 0.04, 0).multiplyScalar(k);
  }
  return c;
}

// Female-only parts (Human Reference Atlas organs) and what they are
const FEMALE_INFO = {
  F_BREAST_L: 'Breast tissue: the milk-producing (mammary) glands and their ducts in fat, on top of the chest muscles. It grows at puberty and changes with pregnancy and age.',
  F_BREAST_R: 'Breast tissue: the milk-producing (mammary) glands and their ducts in fat, on top of the chest muscles. It grows at puberty and changes with pregnancy and age.',
  F_UTERUS: 'The uterus (womb): a hollow, muscular organ in the pelvis between the bladder and the rectum. Its lining builds up and is shed each month, and a pregnancy grows inside it.',
  F_OVARY_L: 'An ovary: one of two almond-sized glands beside the uterus that hold the eggs and make the hormones oestrogen and progesterone.',
  F_OVARY_R: 'An ovary: one of two almond-sized glands beside the uterus that hold the eggs and make the hormones oestrogen and progesterone.',
  F_TUBES: 'The fallopian (uterine) tubes: two narrow tubes from the top of the uterus toward the ovaries. They catch the egg, and fertilisation usually happens here.',
  F_VAGINA: 'The vagina: the muscular passage from the cervix (the neck of the uterus) to the outside of the body.',
  F_URETHRA: 'The female urethra: a short tube, about 4 cm long, that carries urine from the bladder to its opening just in front of the vagina. Its shape here is simplified.',
};
// Visible Human Female parts (female body): what the new ones are
const VHF_INFO = [
  [/cartilage of .*femoral head|cartilage of .*acetabulum/i, 'Articular (hyaline) cartilage of the hip: a smooth, slippery layer, a few millimetres thick, on the ball of the femur and in the socket of the pelvis. It wears thin in hip arthritis.'],
  [/cartilage of .*(condyles|tibial plateau|patella)/i, 'Articular (hyaline) cartilage of the knee: the smooth layer on the ends of the femur and tibia and the back of the kneecap that lets the joint glide. It wears thin in knee arthritis.'],
  [/cartilage of .*(talus|tibia at the ankle)/i, 'Articular cartilage of the ankle: the smooth layer where the tibia and the talus meet.'],
  [/anterior cruciate/i, 'The anterior cruciate ligament (ACL): inside the knee, from the femur to the front of the tibia. It stops the tibia sliding forward and helps control twisting; it is often torn in pivoting sports.'],
  [/posterior cruciate/i, 'The posterior cruciate ligament (PCL): inside the knee, behind the ACL. It stops the tibia sliding backward, for example in a dashboard injury.'],
  [/medial collateral/i, 'The medial collateral ligament (MCL): on the inner side of the knee. It resists the knee being pushed inward (a blow to the outside of the knee).'],
  [/lateral collateral/i, 'The lateral collateral ligament (LCL): on the outer side of the knee, from the femur to the head of the fibula. It resists the knee being pushed outward.'],
  [/^coccyx$/i, 'The coccyx (tailbone): three to five small fused vertebrae at the bottom of the spine.'],
];
// which detailed page (with Injury mode) a part of the whole body opens in
const DETAIL = [
  ['head', /\b(frontal|parietal|temporal|occipital|sphenoid|ethmoid|nasal bone|maxilla|zygomatic|palatine|vomer|lacrimal|mandible|tooth|hyoid|gingiva|masseter|temporalis)\b/i],
  ['spine', /\b(vertebra|atlas|axis|sacrum|coccyx|intervertebral|rib|costal|sternum|manubrium|xiphoid|erector|multifidus|psoas)\b/i],
  ['hand', /\b(scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate|metacarpal|finger|thumb|carpal|pollicis|palmar|interosse\w* of hand)\b/i],
  ['shoulder', /\b(clavicle|scapula|humerus|radius|ulna|deltoid|supraspinatus|infraspinatus|teres|subscapularis|biceps brachii|triceps|brachialis|coracobrachialis|pectoralis|rhomboid|levator scapulae|serratus anterior|trapezius)\b/i],
  ['leg', /\b(hip bone|femur|tibia|fibula|patella|talus|calcaneus|cuboid|navicular bone|cuneiform bone|metatarsal|toe|sesamoid bone of|gluteus|quadriceps|vastus|rectus femoris|biceps femoris|semitendinosus|semimembranosus|gastrocnemius|soleus|popliteus|sartorius|gracilis|plantaris|adductor|iliotibial|tibialis|fibularis|achilles|calcaneal)\b/i],
];
function detailPage(name) {
  const hit = DETAIL.find(([, re]) => re.test(name)); if (!hit) return null;
  const pg = pageOf(hit[0]), side = /\bleft\b/i.test(name) && ['leg', 'hand', 'shoulder'].includes(hit[0]) ? 'left' : null;
  return { name: pg.name, url: `./${pg.page}${keepParams({ side })}` };
}
const KNEE_PARTS = /femur|tibia|fibula|patella|quadriceps|vastus|rectus femoris|biceps femoris|semitendinosus|semimembranosus|gastrocnemius|popliteus|sartorius|gracilis|plantaris/i;
const packs = {}; // id -> { info, mesh, state(Uint8Array RGBA), tex, parts, loaded, loading }
const allParts = []; // { pack, i, p }
let manifest;
const ui = { selected: null, only: false, glass: true };

// the exercises' studio look (Suri, Dec 12, from fitness-app pictures): one smooth, solid light-grey body with the muscle
// shapes showing, dark shorts, only the worked muscles coloured. The skin is drawn solid but pulled in a few millimetres,
// so the muscles show through where they lie close under it and the gaps between them are filled by a smooth surface
// (no loose fibres or bones showing). Shared by every pack's material.
export const STUDIO = { value: 0 };
export const FACELESS = { value: 0 }; // 1 = mannequin egg head (tried Dec 13; Suri wants the face, Dec 14)
// per segment: bone axis start/end (rest, metres), girth scale, profile kind (1 thigh, 2 shank, 3 upper arm, 4 forearm)
export const LIMB = { a: { value: Array.from({ length: 20 }, () => new THREE.Vector3()) }, b: { value: Array.from({ length: 20 }, () => new THREE.Vector3(0, 1, 0)) }, s: { value: new Array(20).fill(1) }, k: { value: new Array(20).fill(0) } };
// longer upper arms in exercise mode (see lengthenArms in body-rig.js): per side shoulder, elbow (source body) and shift
export const ARMS = { a: { value: [new THREE.Vector3(), new THREE.Vector3()] }, b: { value: [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -1, 0)] }, d: { value: [new THREE.Vector3(), new THREE.Vector3()] } };
export const BODY_TONE = { value: new THREE.Color(0.23, 0.105, 0.05) }; // studio figure colour (linear): specimen brown
function makeMaterial(pack) {
  const pid = pack.info.id, isSkin = pid === 'skin';
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: pid === 'skeleton' ? 0.62 : pid === 'muscles' ? 0.5 : 0.42, metalness: 0,
    clearcoat: ['organs', 'senses', 'arteries', 'veins'].includes(pid) ? 0.5 : pid === 'muscles' ? 0.3 : 0.15, clearcoatRoughness: 0.4,
    sheen: pid === 'muscles' ? 0.25 : 0, sheenColor: 0xd9776a, sheenRoughness: 0.45,
    side: THREE.FrontSide, transparent: isSkin, opacity: isSkin ? 0.55 : 1, depthWrite: !isSkin,
  });
  pack.skinU = skinUniforms(pack.info);
  pack.skinU.uHeadSolid = { value: 0 }; // exercises: the face and head as solid skin, the rest a faint outline
  pack.skinU.uHeadC = { value: new THREE.Vector3(0, 1.625, -0.012) }; pack.skinU.uHeadR = { value: new THREE.Vector3(0.078, 0.11, 0.105) }; // studio: faceless egg head (set from the skin in body-ex-mode)
  pack.skinU.uBodyTone = BODY_TONE; pack.skinU.uFaceless = FACELESS;
  // studio: thicker thighs, calves, upper arms and forearms round the bone (set from the rig in body-ex-mode; scale 1 = off)
  pack.skinU.uArmA = ARMS.a; pack.skinU.uArmB = ARMS.b; pack.skinU.uArmD = ARMS.d;
  pack.skinU.uLimbA = LIMB.a; pack.skinU.uLimbB = LIMB.b; pack.skinU.uLimbS = LIMB.s; pack.skinU.uLimbK = LIMB.k;
  pack.skinU.uStudio = STUDIO; // exercises: the clean "fitness app" look (Suri, Dec 12)
  const isMuscle = pack.info.id === 'muscles';
  mat.onBeforeCompile = (sh) => {
    patchSkinning(sh, pack.skinU);
    sh.uniforms.uState = { value: pack.tex }; sh.uniforms.uTexW = { value: pack.tex.image.width };
    sh.uniforms.uSel = { value: -1 }; sh.uniforms.uProj = { value: camera.projectionMatrix }; sh.uniforms.uFemale = { value: SEX === 'female' ? 1 : 0 }; mat.userData.shader = sh;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPart; attribute float aOuter; uniform sampler2D uState; uniform float uTexW; uniform float uSel; varying vec4 vState; varying float vIsSel; varying float vHead; varying float vShorts; varying float vOuter; varying vec3 vLowY; varying float vPartF; varying float vHair; varying float vExt; uniform float uStudio; uniform vec3 uHeadC; uniform vec3 uHeadR; uniform float uFaceless; uniform vec3 uLimbA[20]; uniform vec3 uLimbB[20]; uniform float uLimbS[20]; uniform float uLimbK[20]; uniform vec3 uArmA[2]; uniform vec3 uArmB[2]; uniform vec3 uArmD[2]; uniform float uFemale;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float pi = aPart; vec2 uvS = vec2((mod(pi, uTexW) + 0.5) / uTexW, (floor(pi / uTexW) + 0.5) / float(textureSize(uState, 0).y));
        vState = texture2D(uState, uvS); vIsSel = abs(pi - uSel) < 0.5 ? 1.0 : 0.0;
        vHead = (abs(aSeg.x - 3.0) < 0.5 ? 1.0 - aSeg.z / 255.0 : 0.0) + (abs(aSeg.y - 3.0) < 0.5 ? aSeg.z / 255.0 : 0.0);
        if (vState.a < 0.1) transformed = vec3(0.0);
        // exercise mode: the upper arm a little longer, everything below the elbow moved down with it
        if (uPosed > 0.5) { float sga = aSeg.z > 127.0 ? aSeg.y : aSeg.x; int ai = sga > 3.5 && sga < 8.5 ? 0 : sga > 8.5 && sga < 13.5 ? 1 : -1;
          if (ai >= 0) { vec3 aw = uMin + transformed * uSize, aab = uArmB[ai] - uArmA[ai];
            float at = (sga < 4.5 || abs(sga - 9.0) < 0.5) ? clamp(dot(aw - uArmA[ai], aab) / dot(aab, aab), 0.0, 1.0) : 1.0;
            transformed = (aw + uArmD[ai] * at - uMin) / uSize; } }
        vShorts = 0.0; vOuter = aOuter; vLowY = vec3(0.0); vPartF = aPart; vHair = 0.0; vExt = 0.0;
        ${isSkin || isMuscle ? `if (uStudio > 0.5) {
          // healthy, fit limbs (Suri, Dec 14: "thighs and biceps are very thin"; anatomy review): the source body is a lean
          // scan (thigh ~42 cm round, fit adult ~54 cm), so each limb is widened round its bone, fullest at the muscle belly
          // and back to normal near the knee, elbow, wrist, ankle, groin and armpit
          { float sgl = aSeg.z > 127.0 ? aSeg.y : aSeg.x; int li = int(sgl + 0.5); float ls = uLimbS[li];
            if (ls != 1.0) {
              vec3 la = uLimbA[li], lb = uLimbB[li], lw = uMin + transformed * uSize, ld = lb - la;
              float lt = dot(lw - la, ld) / dot(ld, ld), lk = uLimbK[li], lf;
              if (lk < 1.5) lf = smoothstep(0.0, 0.2, lt) * (1.0 - smoothstep(0.62, 0.95, lt));
              else if (lk < 2.5) lf = smoothstep(0.06, 0.22, lt) * (1.0 - smoothstep(0.45, 0.8, lt));
              else if (lk < 3.5) lf = smoothstep(0.1, 0.32, lt) * (1.0 - smoothstep(0.68, 0.92, lt));
              else lf = smoothstep(0.02, 0.14, lt) * (1.0 - smoothstep(0.35, 0.75, lt));
              vec3 lc = la + ld * lt;
              lw = lc + (lw - lc) * (1.0 + (ls - 1.0) * lf);
              transformed = (lw - uMin) / uSize;
            }
          }
          // female figure: hips a little wider than the shared skeleton gives (anatomy review, Dec 14)
          if (uFemale > 0.5) { vec3 fw = uMin + transformed * uSize;
            float hb = smoothstep(0.7, 0.84, fw.y) * (1.0 - smoothstep(0.98, 1.1, fw.y));
            fw.x *= 1.0 + 0.07 * hb; transformed = (fw - uMin) / uSize; }
          vec3 rw = uMin + transformed * uSize; float sg = aSeg.z > 127.0 ? aSeg.y : aSeg.x;
          float low = (sg < 1.5 || abs(sg - 14.0) < 0.5 || abs(sg - 17.0) < 0.5) ? 1.0 : 0.0;
          vShorts = low * smoothstep(0.705, 0.725, rw.y) * (1.0 - smoothstep(0.985, 1.005, rw.y)); vLowY = vec3(low, rw.y, (sg > 0.5 && sg < 2.5) ? 1.0 : 0.0);
        }` : ''}
        ${isMuscle ? `if (uStudio > 0.5) { // about 15% more muscular (Suri, Dec 14): every muscle a few mm thicker, none on hands, feet, head
          float sgm = aSeg.z > 127.0 ? aSeg.y : aSeg.x;
          float extm = (sgm > 5.5 && sgm < 8.5) || (sgm > 10.5 && sgm < 13.5) || abs(sgm - 16.0) < 0.5 || abs(sgm - 19.0) < 0.5 ? 1.0 : 0.0;
          float corem = (sgm < 2.5 || abs(sgm - 14.0) < 0.5 || abs(sgm - 17.0) < 0.5) ? 1.0 : 0.0;
          float grow = mix(mix(0.003, 0.005, corem), 0.0, extm) * (1.0 - smoothstep(0.2, 0.8, vHead));
          transformed += grow * normalize(normal / uSize) / uSize;
        }` : ''}

        ${isSkin ? `if (uStudio > 0.5) {
          float sg = aSeg.z > 127.0 ? aSeg.y : aSeg.x;
          float ext = (sg > 5.5 && sg < 8.5) || (sg > 10.5 && sg < 13.5) || abs(sg - 16.0) < 0.5 || abs(sg - 19.0) < 0.5 ? 1.0 : 0.0; // hands, feet: thin
          float core = (sg < 2.5 || abs(sg - 14.0) < 0.5 || abs(sg - 17.0) < 0.5) ? 1.0 : 0.0; // trunk, thighs: thicker fat
          float shrink = aOuter * mix(mix(0.008, 0.02, core), 0.0, ext) * (1.0 - smoothstep(0.2, 0.8, vHead)) * (1.0 - vShorts) - 0.004 * vShorts * aOuter;
          transformed -= shrink * normalize(normal) / uSize;
          vExt = ext;
          // female figure: the head data has no hair, so the scalp is drawn as short dark hair, a little raised (Dec 14)
          if (uFemale > 0.5 && vHead > 0.5 && aPart < 0.5) { vec3 hw1 = uMin + transformed * uSize, hq = (hw1 - uHeadC) / uHeadR;
            float thr = mix(0.42, -0.62, smoothstep(0.25, -0.55, hq.z));
            vHair = smoothstep(thr - 0.04, thr + 0.04, hq.y);
            transformed += 0.005 * vHair * normalize(normal / uSize) / uSize; }
          // faceless mannequin head (Suri, Dec 13): the head is moved onto a smooth egg, no face, ears or hair
          vec3 hw = uMin + transformed * uSize, hd3 = (hw - uHeadC) / uHeadR;
          float hf = smoothstep(uHeadC.y - uHeadR.y * 1.02, uHeadC.y - uHeadR.y * 0.55, hw.y) * step(0.5, vHead) * uFaceless;
          hw = mix(hw, uHeadC + uHeadR * normalize(hd3), hf);
          transformed = (hw - uMin) / uSize;
          if (aPart > 0.5 && uFaceless > 0.5) transformed = vec3(0.0); // eyebrows, hair, lips: not on a mannequin
        }` : ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        ${isSkin ? `if (uStudio > 0.5) {
          vec3 hw0 = uMin + position * uSize, hn = (hw0 - uHeadC) / (uHeadR * uHeadR);
          float hv = (abs(aSeg.x - 3.0) < 0.5 ? 1.0 - aSeg.z / 255.0 : 0.0) + (abs(aSeg.y - 3.0) < 0.5 ? aSeg.z / 255.0 : 0.0);
          float hf0 = smoothstep(uHeadC.y - uHeadR.y * 1.02, uHeadC.y - uHeadR.y * 0.55, hw0.y) * step(0.5, hv) * uFaceless;
          vec3 on = normalize(objectNormal / uSize);
          objectNormal = uSize * normalize(mix(on, normalize(hn), hf0));
        }` : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vState; varying float vIsSel; varying float vHead; varying float vShorts; varying float vOuter; varying vec3 vLowY; varying float vPartF; varying float vHair; varying float vExt; uniform float uFaceless; uniform float uHeadSolid; uniform float uFemale; uniform float uStudio; uniform mat4 uProj;\nuniform vec3 uBodyTone;\n#define STUDIO_BODY uBodyTone\n#define STUDIO_SHORTS vec3(0.014, 0.016, 0.02)')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `if (vState.a < 0.1) discard;
        ${isMuscle ? 'if (uStudio > 0.5 && vHead > 0.5) discard; // studio: the real face covers the head' : ''}
        ${isSkin ? 'gl_FragDepth = gl_FragCoord.z;' : ''}
        vec4 diffuseColor = vec4( diffuse * vState.rgb, opacity );
        if (vIsSel > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35, 0.62, 1.0), 0.35);
        diffuseColor.a = mix(diffuseColor.a, 1.0, uHeadSolid * smoothstep(0.35, 0.9, vHead));
        if (uStudio > 0.5) {
          float vShorts = step(0.5, vLowY.x) * step(0.715, vLowY.y) * step(vLowY.y, 0.995); // crisp edges
          vShorts = max(vShorts, uFemale * step(0.5, vLowY.z) * step(1.14, vLowY.y) * step(vLowY.y, 1.36)); // and a sports top
          ${isSkin ? `float hd = smoothstep(0.35, 0.9, vHead);
          if (vOuter < 0.5 && hd < 0.5) discard; // the skin's inner surface would show as a pale outline
          diffuseColor.rgb = mix(mix(STUDIO_BODY * 0.88, STUDIO_SHORTS, vShorts), diffuseColor.rgb * mix(vec3(1.0), STUDIO_BODY / vec3(0.745, 0.455, 0.32), 0.8), hd * (1.0 - uFaceless)); diffuseColor.a = 1.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.028, 0.017, 0.011), vHair); // skin a shade darker: the gaps between muscles read as shadow; the real face, toned to the body (Suri, Dec 14)
          { vec3 vp = -vViewPosition; vec3 vp2 = vp * (1.0 + 0.03 * (1.0 - hd) * (1.0 - 0.8 * vExt) / length(vp)); vec4 cl = uProj * vec4(vp2, 1.0);
            gl_FragDepth = (cl.z / cl.w) * 0.5 + 0.5; }`
          : isMuscle ? `if (vState.a > 0.99) diffuseColor.rgb = mix(STUDIO_BODY * (0.84 + 0.3 * fract(sin(vPartF * 12.9898) * 43758.5453)), STUDIO_SHORTS, vShorts); // each muscle its own shade (Suri, Dec 14)` : ''}
        }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        ${isSkin || isMuscle ? `if (uStudio > 0.5) { // studio: matte figure and shorts (no glassy shine, no pink sheen)
          float shm = step(0.5, vLowY.x) * step(0.715, vLowY.y) * step(vLowY.y, 0.995);
          material.roughness = mix(material.roughness, 0.9, shm);
          ${isSkin ? 'material.roughness = max(mix(material.roughness, 0.8, vHair), 0.82); // matte: no pale glints where the skin shows between muscles' : ''}
          #ifdef USE_CLEARCOAT
          material.clearcoat = 0.0; // no wet shine streaks on the brown figure
          #endif
          #ifdef USE_SHEEN
          material.sheenColor = vec3(0.0);
          #endif
        }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vIsSel > 0.5) totalEmissiveRadiance += vec3(0.05, 0.10, 0.20);
        // exercises: a worked part glows (alpha below 1 = glow amount)
        if (vState.a < 0.99) totalEmissiveRadiance += diffuseColor.rgb * (1.0 - vState.a) * 1.1;
        ${isMuscle ? `// muscles: darker toward their edges, so each muscle reads as its own shape
        { float ndv = abs(dot(normalize(normal), normalize(vViewPosition))); diffuseColor.rgb *= mix(uStudio > 0.5 ? 0.45 : 0.42, 1.0, smoothstep(0.05, 0.6, ndv)); }` : ''}
        ${isSkin || isMuscle ? `// studio: a cool rim light round the outline, so the body stands out from the dark room (artist review, Dec 13)
        if (uStudio > 0.5) { float ndv2 = abs(dot(normalize(normal), normalize(vViewPosition)));
          float sh2 = step(0.5, vLowY.x) * step(0.715, vLowY.y) * step(vLowY.y, 0.995); // no rim on the shorts: it made them look like glass
          totalEmissiveRadiance += vec3(0.75, 0.6, 0.5) * pow(1.0 - ndv2, 3.0) * 0.0 * (1.0 - sh2); } // rim off (Dec 14): it lit the skin between muscles as pale flecks` : ''}`);
  };
  mat.customProgramCacheKey = () => `body-${pid}`; // the packs' shaders differ (skin, muscles), not only their values
  // bone health meter: porous, paler bone (only bone-coloured parts: not cartilage, discs or teeth)
  if (pack.info.id === 'skeleton') patchBoneHealth(mat, { world: true, unit: 0.01, boneOnly: 'step(vState.b + 0.08, vState.r) * step(0.5, vState.g + 0.2)' });
  return mat;
}

async function fetchPack(info) {
  const res = await fetch(`${import.meta.env.BASE_URL}${DIR}${info.file}`);
  let buf = await res.arrayBuffer();
  const u8 = new Uint8Array(buf, 0, 2);
  if (u8[0] === 0x1f && u8[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return buf;
}

async function loadPack(id) {
  const pk = packs[id]; if (pk.mesh || pk.loading) return pk.loading;
  setSysState(id, 'loading');
  pk.loading = (async () => {
    const info = pk.info, buf = await fetchPack(info), L = info.layout;
    const g = new THREE.BufferGeometry();
    const q16 = new Uint16Array(buf, L.pos, info.nv * 3);
    if (id === 'skin') { // no private parts: smooth the skin there (in metres, then back)
      const P = new Float32Array(info.nv * 3), sz = info.max.map((v, a) => v - info.min[a]);
      for (let i = 0; i < P.length; i++) P[i] = info.min[i % 3] + (q16[i] / 65535) * sz[i % 3];
      flattenPrivate(P, { N: new Int8Array(buf, L.nrm, info.nv * 3), nScale: 127 });
      for (let i = 0; i < P.length; i++) q16[i] = Math.round(Math.min(1, Math.max(0, (P[i] - info.min[i % 3]) / sz[i % 3])) * 65535);
    }
    g.setAttribute('position', new THREE.BufferAttribute(q16, 3, true));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, L.nrm, info.nv * 3), 3, true));
    g.setAttribute('aPart', new THREE.BufferAttribute(new Uint16Array(buf, L.pid, info.nv), 1, false));
    const local = new Uint16Array(buf, L.idx, info.nt * 3), idx = new Uint32Array(info.nt * 3);
    for (const p of info.parts) for (const [v0, , t0, tc] of p.pieces || [[p.v0, p.vc, p.t0, p.tc]]) { const a = t0 * 3, b = a + tc * 3; for (let i = a; i < b; i++) idx[i] = local[i] + v0; }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const size = new THREE.Vector3().fromArray(info.max).sub(new THREE.Vector3().fromArray(info.min));
    const mesh = new THREE.Mesh(g, makeMaterial(pk));
    mesh.position.fromArray(info.min); mesh.scale.copy(size);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), 0.9); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1));
    mesh.userData.pack = id; mesh.renderOrder = id === 'skin' ? 2 : 0;
    scene.add(mesh); pk.mesh = mesh;
    setSysState(id, pk.on ? 'on' : 'off'); mesh.visible = pk.on;
    applyFocus();
    (window.requestIdleCallback || setTimeout)(() => { if (!g.boundsTree) g.boundsTree = new MeshBVH(g, { indirect: true }); });
  })();
  return pk.loading;
}

function partState(pk) {
  const n = pk.info.parts.length, w = Math.min(1024, n), h = Math.ceil(n / w);
  const data = new Uint8Array(w * h * 4);
  pk.info.parts.forEach((p, i) => { const c = partColor(p); data[i * 4] = c.r * 255; data[i * 4 + 1] = c.g * 255; data[i * 4 + 2] = c.b * 255; data[i * 4 + 3] = 255; });
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); tex.needsUpdate = true;
  pk.state = data; pk.tex = tex; pk.hidden = new Set();
}
function refreshVisibility(pk) {
  const sel = ui.selected;
  pk.info.parts.forEach((p, i) => {
    let vis = !pk.hidden.has(i) && !p.private;
    if (ui.only && sel) vis = sel.pack === pk.info.id && sel.i === i;
    pk.state[i * 4 + 3] = vis ? 255 : 0;
  });
  pk.tex.needsUpdate = true;
}

// Glass focus: everything except the selected part turns to glass.
let selMesh = null;
function applyFocus() {
  const sel = ui.selected, glass = ui.glass && sel && !ui.only;
  for (const pk of Object.values(packs)) {
    if (!pk.mesh) continue;
    refreshVisibility(pk);
    const m = pk.mesh.material, sh = m.userData.shader;
    if (sh) sh.uniforms.uSel.value = sel && sel.pack === pk.info.id ? sel.i : -1;
    const skin = pk.info.id === 'skin';
    m.transparent = glass || skin; m.opacity = glass ? (pk.info.id === 'skeleton' ? 0.14 : 0.05) : skin ? (ui.skinOpacity ?? 0.55) : 1; m.depthWrite = !(glass || skin) || (skin && !!ui.skinOpacity && !glass);
    // studio look: the skin is solid, but its depth is pushed back a few centimetres (except the face), so the muscles
    // just under it draw in front: a smooth body where no muscle is (gaps, joints), every muscle shape in front
    pk.mesh.renderOrder = skin ? 2 : 0;
    if (STUDIO.value && !glass && skin) { m.transparent = false; m.opacity = 1; m.depthWrite = true; }
    m.needsUpdate = true;
  }
  if (selMesh) { scene.remove(selMesh); selMesh.geometry.dispose(); selMesh = null; }
  if (glass) { // solid copy of the selected part drawn over the glass
    const pk = packs[sel.pack], g = pk.mesh.geometry, p = pk.info.parts[sel.i];
    const sub = new THREE.BufferGeometry();
    for (const a of ['position', 'normal']) { const src = g.attributes[a]; sub.setAttribute(a, new THREE.BufferAttribute(src.array.slice(p.v0 * 3, (p.v0 + p.vc) * 3), 3, true)); }
    const ix = new Uint16Array(p.tc * 3); for (let i = 0; i < p.tc * 3; i++) ix[i] = g.index.array[p.t0 * 3 + i] - p.v0;
    sub.setIndex(new THREE.BufferAttribute(ix, 1));
    const c = partColor(p);
    selMesh = new THREE.Mesh(sub, new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.5, clearcoat: 0.3, emissive: 0x0d1a33, transparent: true, opacity: 1 }));
    selMesh.position.copy(pk.mesh.position); selMesh.scale.copy(pk.mesh.scale); selMesh.renderOrder = 10;
    scene.add(selMesh);
  }
}

// ---------- Selection and info ----------
function select(packId, i, { fly = false } = {}) {
  if (packId == null) { ui.selected = null; ui.only = false; $('#act-only').setAttribute('aria-pressed', 'false'); $('#info').classList.add('hidden'); applyFocus(); return; }
  const p = packs[packId].info.parts[i];
  ui.selected = { pack: packId, i };
  const [group, what0] = SYSTEM_INFO[p.system] || ['Part', ''];
  const fem = FEMALE_INFO[p.id];
  const vhf = p.vhf ? (VHF_INFO.find(([re]) => re.test(p.name))?.[1] || what0) + ' Shape from the Visible Human Female scans (a real woman), fitted to this body. (Preview: waiting for a doctor to review.)' : null;
  const what = fem ? fem + ' (Preview: waiting for a doctor to review.)' : vhf || what0;
  $('#info-group').textContent = group; $('#info-name').textContent = p.name; $('#info-what').textContent = what;
  const dp = detailPage(p.name);
  $('#act-knee').hidden = !dp;
  if (dp) { $('#act-knee').href = dp.url; $('#act-knee').textContent = `Open ${dp.name.toLowerCase()} injuries`; }
  $('#info').classList.remove('hidden');
  applyFocus();
  if (fly) zoomTo(packId, i);
}
function zoomTo(packId, i) { const p = packs[packId].info.parts[i]; flyTo(new THREE.Vector3(...p.c), null, Math.max(0.2, p.r * 3.8)); }
$('#info-close').onclick = () => select(null);
$('#act-zoom').onclick = () => ui.selected && zoomTo(ui.selected.pack, ui.selected.i);
$('#act-only').onclick = () => { if (!ui.selected) return; ui.only = !ui.only; $('#act-only').setAttribute('aria-pressed', String(ui.only)); applyFocus(); if (ui.only) zoomTo(ui.selected.pack, ui.selected.i); };
$('#act-hide').onclick = () => { if (!ui.selected) return; packs[ui.selected.pack].hidden.add(ui.selected.i); select(null); };
$('#showall').onclick = () => { for (const pk of Object.values(packs)) pk.hidden?.clear(); select(null); };
$('#glass').onclick = () => { ui.glass = !ui.glass; $('#glass').setAttribute('aria-pressed', String(ui.glass)); applyFocus(); };

// ---------- Picking ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
ray.firstHitOnly = false;
function partOfFace(info, f) { let lo = 0, hi = info.parts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (info.parts[m].t0 <= f) lo = m; else hi = m - 1; } return lo; }
// the part under one screen point, or null
function partAt(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const meshes = Object.values(packs).filter((pk) => pk.mesh && pk.mesh.visible && pk.info.id !== 'skin').map((pk) => pk.mesh);
  if (packs.skin?.mesh?.visible && !meshes.length) meshes.push(packs.skin.mesh);
  for (const m of meshes) if (!m.geometry.boundsTree) m.geometry.boundsTree = new MeshBVH(m.geometry, { indirect: true });
  const hits = ray.intersectObjects(meshes, false);
  for (const h of hits) {
    const pk = packs[h.object.userData.pack], i = partOfFace(pk.info, h.faceIndex);
    if (pk.state[i * 4 + 3] === 0) continue;
    return { id: pk.info.id, i };
  }
  return null;
}
// a fingertip is wider than a nerve or vessel: on touch screens the nearest part around the tap counts
function pick(x, y, touch) {
  if (EXPAGE || exMode?.isOpen()) return; // the moved body is not where the picking copy is
  const near = fingerPick(x, y, touch, partAt);
  if (near) select(near.hit.id, near.hit.i); else select(null);
}
let down = null;
canvas.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; down = tapStart(e); anim = null; });
canvas.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('pointerup', (e) => {
  if (!down || !e.isPrimary) return;
  if (isTap(down, e)) pick(e.clientX, e.clientY, down.touch);
  down = null;
});

// ---------- UI: systems, search, views ----------
function setSysState(id, s) { const b = document.querySelector(`[data-sys="${id}"]`); if (!b) return; b.dataset.state = s; b.setAttribute('aria-pressed', String(packs[id].on)); }
async function setSystem(id, on) {
  const pk = packs[id]; pk.on = on;
  if (on && !pk.mesh) await loadPack(id);
  if (on) exMode?.prepare(pk);
  if (pk.mesh) pk.mesh.visible = on;
  if (!on && ui.selected?.pack === id) select(null);
  setSysState(id, on ? 'on' : 'off');
}
function buildSystemsUI() {
  const list = $('#sys-list');
  for (const info of manifest.packs) {
    const b = document.createElement('button');
    b.className = 'sys'; b.dataset.sys = info.id; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="dot" style="background:#${new THREE.Color(BASE_COLOR[info.parts[0]?.system] ?? 0xcccccc).getHexString()}"></span>${info.label}<span class="size">${(info.bytes / 1e6).toFixed(1)} MB</span>`;
    b.onclick = () => setSystem(info.id, !packs[info.id].on);
    list.appendChild(b);
  }
  $('#sys-toggle').onclick = () => { const c = document.querySelector('.systems').classList.toggle('collapsed'); $('#sys-toggle').textContent = c ? 'Show' : 'Hide'; $('#sys-toggle').setAttribute('aria-expanded', String(!c)); };
  if (innerWidth < 700) $('#sys-toggle').click();
}
// one search box: parts of this body first, then injuries, structures and pages elsewhere in the app
const bnorm = (t) => ` ${t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
mountSearch($('#search'), $('#results'), { here: 'body', max: 30, extra: () => allParts.map((a) => ({
  kind: 'part', limb: 'body', label: a.p.name, sub: packs[a.pack].info.label, text: a.ntext ||= bnorm(a.p.name),
  run: async () => { $('#search').value = a.p.name; await setSystem(a.pack, true); select(a.pack, a.i, { fly: true }); },
})) });
mountNav($('.modes'), 'body');
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => flyTo(controls.target.clone(), VIEWS[b.dataset.view], camera.position.distanceTo(controls.target));
$('#reset').onclick = () => goRegion('whole');
$('#region').onchange = (e) => { goRegion(e.target.value); e.target.value = ''; };

// ---------- Bone health meter ----------
// Same meter as the region pages; at the severe end T7, T11, T12 and L1 collapse at the front (wedge) and turn orange.
const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const vertName = (id) => `${cap(ORD[Number(id.slice(1)) - 1])} ${id[0] === 't' ? 'thoracic' : 'lumbar'} vertebra`;
// the disc below a vertebra is "Intervertebral disk of <vertebra>"; the one below T12 is just "Intervertebral disk"
const discBelow = (id) => (id === 't12' ? 'Intervertebral disk' : `Intervertebral disk of ${vertName(id).toLowerCase()}`);
const prevOf = (id) => (id === 'l1' ? 't12' : `${id[0]}${Number(id.slice(1)) - 1}`);
const nextOf = (id) => (id === 't12' ? 'l1' : `${id[0]}${Number(id.slice(1)) + 1}`);
let bodyWedges = null;
function buildBodyWedges() {
  const pk = packs.skeleton; if (!pk?.mesh) return null;
  const attr = pk.mesh.geometry.attributes.position, parts = pk.info.parts;
  const sz = new THREE.Vector3().fromArray(pk.info.max).sub(new THREE.Vector3().fromArray(pk.info.min));
  const s = [sz.x / 65535, sz.y / 65535, sz.z / 65535];
  const find = (name) => parts.findIndex((p) => p.name === name);
  const ranges = (p) => p.pieces || [[p.v0, p.vc]];
  const verts = [], marks = [], discs = new Map();
  for (const id of Object.keys(WEDGES)) {
    const i = find(vertName(id)), ia = find(vertName(prevOf(id))), ib = find(vertName(nextOf(id)));
    if (i < 0 || ia < 0 || ib < 0) continue;
    const up = new THREE.Vector3(...parts[ia].c).sub(new THREE.Vector3(...parts[ib].c)).toArray();
    const p = parts[i];
    // a vertebra stored in several pieces: each piece collapses about its own middle (rare; normally one piece)
    for (const [v0, vc] of ranges(p)) {
      const v = verts.length;
      verts.push({ arr: attr.array, start: v0, count: vc, s, cm: 0.01, amount: WEDGES[id], up });
      for (const [dn, side] of [[discBelow(prevOf(id)), 1], [discBelow(id), -1]]) {
        const di = find(dn); if (di < 0) continue;
        for (const [d0, dc] of ranges(parts[di])) {
          const key = `${d0}`; if (!discs.has(key)) discs.set(key, { arr: attr.array, start: d0, count: dc, s, refs: [] });
          discs.get(key).refs.push({ v, side });
        }
      }
    }
    marks.push({ i, base: pk.state.slice(i * 4, i * 4 + 3) });
  }
  return { attr, apply: makeCollapse({ verts, discs: [...discs.values()] }), marks };
}
const bone = mountBoneHealth({ side: 'right', onChange: (v) => {
  BONE_LOSS.value = v / 100;
  const k = wedgeAmount(v);
  bodyWedges ||= buildBodyWedges();
  if (bodyWedges && bodyWedges.k !== k) {
    bodyWedges.k = k; const pk = packs.skeleton;
    bodyWedges.apply(k);
    for (const w of bodyWedges.marks) for (let c = 0; c < 3; c++) pk.state[w.i * 4 + c] = Math.round(w.base[c] + ([242, 115, 51][c] - w.base[c]) * 0.5 * k);
    bodyWedges.attr.needsUpdate = true; pk.tex.needsUpdate = true; pk.mesh.geometry.boundsTree?.refit();
  }
  $('#bone-btn').textContent = bone.label(); $('#bone-btn').setAttribute('aria-pressed', String(bone.isOpen()));
} });
bone.onClose(() => $('#bone-btn').setAttribute('aria-pressed', 'false'));
{
  const b = document.createElement('button'); b.id = 'bone-btn'; b.className = 'toggle'; b.setAttribute('aria-pressed', 'false'); b.textContent = 'Bone health';
  b.title = 'Slide from healthy bone to osteoporosis and see the skeleton change';
  $('#showall').after(b);
  b.onclick = async () => { if (bone.isOpen()) bone.close(); else { if (!packs.skeleton.on) await setSystem('skeleton', true); bone.open(); } b.setAttribute('aria-pressed', String(bone.isOpen())); };
}
// the card sits above the toolbar
const setTbh = () => document.documentElement.style.setProperty('--tbh', `${$('.toolbar').offsetHeight}px`);
addEventListener('resize', setTbh); setTbh();

// ---------- Exercises on the whole body ----------
let exMode = null;
const recorder = {}; // filled by the exercise mode: the player and the body's points
const video = EXPAGE ? mountExerciseVideo({ canvas, camera, controls, views: VIEWS, recorder,
  setFrame: (f) => { videoFrame = f; resize(); }, redraw: () => modesty.render(scene, camera), stopFlight: (finish) => { if (anim && finish) stepAnim(Infinity); anim = null; },
  sex: SEX }) : null;
function buildExerciseMenu() {
  const GROUPS = [['hand', 'Hand and wrist'], ['leg', 'Knee, hip and leg']];
  const WHERE = (a) => (a.on?.seat != null ? 'sitting' : a.on?.mat != null ? 'lying down' : 'standing');
  if (!EXPAGE) { // the Body Explorer: the menu opens the Exercises page
    const sel = document.createElement('select'); sel.id = 'ex-pick'; sel.setAttribute('aria-label', 'Show a home exercise on the body');
    sel.innerHTML = `<option value="">Exercises…</option>${GROUPS.map(([k, label]) => `<optgroup label="${label}">${Object.entries(BODY_ANIMS).filter(([, a]) => a.from === k).map(([id]) => `<option value="${id}">${EXERCISES[id]?.name || id}</option>`).join('')}</optgroup>`).join('')}`;
    sel.onchange = () => { const id = sel.value; sel.value = ''; if (id) location.href = `./exercises.html${keepParams({ ex: id, sex: SEX === 'female' ? 'female' : null })}`; };
    $('#region').after(sel);
    return;
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // filters (v0.63, Suri Dec 10): body part, position, what you need, level; one choice per row, "All" clears it
  let moreOpen = false;
  const F = { cond: null, part: null, pos: null, kit: null, level: null };
  // conditions come from the recovery plans: each plan lists its exercises (Suri: "align the exercises to conditions")
  const planEx = (pl) => [...new Set((pl.stages || []).flatMap((st) => st.ex || []))];
  const CONDS = Object.entries(PLANS).map(([k, pl]) => ({ k, title: pl.title + (k === 'sprainArm' ? ' (arm)' : ''), ex: planEx(pl) }))
    .filter((c) => c.ex.some((id) => BODY_ANIMS[id])).sort((a, b) => a.title.localeCompare(b.title));
  const ROWS = [['part', 'Body part', PARTS], ['pos', 'Position', POSITIONS], ['kit', 'You need', KIT], ['level', 'Level', LEVELS]];
  const used = (key) => new Set(Object.keys(BODY_ANIMS).flatMap((id) => { const i = EX_INFO[id]; if (!i) return []; const v = i[key]; return (Array.isArray(v) ? v : [v]).map(String); }));
  const fits = (id) => { const i = EX_INFO[id] || {}; if (!EX_INFO[id]) return !F.cond || CONDS.find((c) => c.k === F.cond).ex.includes(id);
    if (F.cond && !CONDS.find((c) => c.k === F.cond).ex.includes(id)) return false;
    return (!F.part || i.part.includes(F.part)) && (!F.pos || i.pos === F.pos) && (!F.kit || (F.kit === 'none' ? i.kit.every((k) => k === 'none' || k === 'towel') : i.kit.includes(F.kit))) && (!F.level || String(i.level) === F.level); };
  function drawFilters() {
    $('#ex-filters').innerHTML = `<label class="ex-frow ex-cond"><span>Condition</span><select id="ex-cond" aria-label="Condition"><option value="">All conditions</option>${CONDS.map((c) => `<option value="${c.k}"${F.cond === c.k ? ' selected' : ''}>${esc(c.title)}</option>`).join('')}</select></label>` + ROWS.map(([key, label, names], ri) => { const have = used(key);
      return `${ri === 1 ? `<details class="ex-more"${moreOpen || F.pos || F.kit || F.level ? ' open' : ''}><summary>More filters: position, what you need, level</summary>` : ''}<div class="ex-frow"><span>${label}</span><button type="button" data-f="${key}" data-v="" aria-pressed="${!F[key]}">All</button>${Object.entries(names).filter(([v]) => have.has(v)).map(([v, n]) => `<button type="button" data-f="${key}" data-v="${v}" aria-pressed="${F[key] === v}">${esc(n)}</button>`).join('')}</div>${ri === ROWS.length - 1 ? '</details>' : ''}`; }).join('');
  }
  function drawList() {
    const shown = Object.keys(BODY_ANIMS).filter(fits).length, all = Object.keys(BODY_ANIMS).length;
    const c = F.cond && CONDS.find((x) => x.k === F.cond), notYet = c ? c.ex.filter((id) => !BODY_ANIMS[id]).length : 0;
    $('#ex-groups').innerHTML = `<p class="ex-count">${shown === all ? `${all} exercises` : `${shown} of ${all} exercises · <button type="button" data-clear>Show all</button>`}${notYet ? `<br>${notYet} more exercise${notYet > 1 ? 's' : ''} in this condition's plan ${notYet > 1 ? 'are' : 'is'} not in 3D yet.` : ''}</p>` + GROUPS.map(([k, label]) => {
      const items = Object.entries(BODY_ANIMS).filter(([id, a]) => a.from === k && fits(id)); if (!items.length) return '';
      return `<section class="ex-group"><h3>${esc(label)}</h3><ul>${items.map(([id, a]) => `<li><button type="button" data-ex="${id}"><b>${esc(EXERCISES[id]?.name || id)}</b><span>${WHERE(a)}${a.reps ? ` · ${a.reps} times` : ''}${EX_INFO[id] ? `<i class="ex-lv">${LEVELS[EX_INFO[id].level]}</i>` : ''}</span></button></li>`).join('')}</ul></section>`; }).join('');
    markExercise(exMode?.current?.() || new URLSearchParams(location.search).get('ex'));
  }
  { const q = new URLSearchParams(location.search).get('cond'); if (q && CONDS.some((c) => c.k === q)) F.cond = q; }
  drawFilters(); drawList();
  $('#ex-filters').addEventListener('toggle', (e) => { if (e.target.classList?.contains('ex-more')) moreOpen = e.target.open; }, true);
  $('#ex-filters').addEventListener('change', (e) => { if (e.target.id !== 'ex-cond') return; F.cond = e.target.value || null; drawList();
    const u = new URL(location.href); if (F.cond) u.searchParams.set('cond', F.cond); else u.searchParams.delete('cond'); history.replaceState(null, '', u); });
  $('#ex-filters').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; F[b.dataset.f] = b.dataset.v || null; drawFilters(); drawList(); });
  $('#ex-groups').addEventListener('click', (e) => { if (e.target.closest('[data-clear]')) { for (const k in F) F[k] = null; drawFilters(); drawList(); { const u = new URL(location.href); u.searchParams.delete('cond'); history.replaceState(null, '', u); } } });
  $('#ex-groups').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ex]'); if (!b) return;
    exMode.start(b.dataset.ex);
    const u = new URL(location.href); u.searchParams.set('ex', b.dataset.ex); u.searchParams.delete('paused'); history.replaceState(null, '', u);
    if (innerWidth < 760) $('#ex-list').classList.add('collapsed');
  });
  $('#ex-list-toggle').onclick = () => { const c = $('#ex-list').classList.toggle('collapsed'); $('#ex-list-toggle').textContent = c ? 'Show' : 'Hide'; $('#ex-list-toggle').setAttribute('aria-expanded', String(!c)); };
}
function markExercise(id) {
  for (const b of document.querySelectorAll('#ex-groups [data-ex]')) b.setAttribute('aria-current', String(b.dataset.ex === id));
}

// ---------- Loop ----------
const fpsEl = $('#fps'); let frames = 0, fpsT = performance.now();
if (qs.has('fps')) fpsEl.hidden = false;
function loop(now) {
  stepAnim(now); controls.update(); modesty.render(scene, camera); video?.frame(now);
  frames++; if (now - fpsT > 1000) { fpsEl.textContent = `${Math.round((frames * 1000) / (now - fpsT))} fps`; frames = 0; fpsT = now; }
  requestAnimationFrame(loop);
}

(async () => {
  const t0 = performance.now();
  manifest = await (await fetch(`${import.meta.env.BASE_URL}${DIR}manifest.json`)).json();
  for (const info of manifest.packs) {
    packs[info.id] = { info, on: false }; partState(packs[info.id]);
    for (const p of info.parts) if (NO_SHOW.test(p.name)) p.private = true; // left out (Suri, Dec 9)
    info.parts.forEach((p, i) => !p.private && allParts.push({ pack: info.id, i, p, lname: p.name.toLowerCase() }));
  }
  buildSystemsUI();
  const start = (qs.get('sys') || (EXPAGE ? 'muscles,skin' : 'skeleton')).split(',').filter((s) => packs[s]);
  await Promise.all(start.map((s) => setSystem(s, true)));
  if (qs.has('view')) camera.position.copy(controls.target).add(new THREE.Vector3(...VIEWS[qs.get('view')]).normalize().multiplyScalar(HOME_DIST));
  if (qs.has('region')) { goRegion(qs.get('region')); anim.dur = 1; }
  if (qs.has('find')) { const a = allParts.find((x) => x.lname === qs.get('find').toLowerCase()); if (a) { await setSystem(a.pack, true); select(a.pack, a.i, { fly: true }); anim.dur = 1; if (qs.has('only')) $('#act-only').click(); if (anim) anim.dur = 1; } }
  if (qs.has('bone')) { bone.set(Number(qs.get('bone'))); bone.open(); $('#bone-btn').setAttribute('aria-pressed', 'true'); }
  $('#loading').classList.add('done');
  initEmbed({ name: 'body' });
  exMode = mountBodyExercises({ LIMB, ARMS, sex: SEX, packs, scene, camera, flyTo, setSystem, loadPack, applyFocus, partColor, modesty, ui, allParts, select,
    recorder, onRecord: video?.open, expage: EXPAGE, leftPad: () => (EXPAGE && !$('#ex-list').classList.contains('collapsed') ? 332 : 0), onStart: markExercise, onStop: () => markExercise(null),
    privateRegion: null, keepRegion: SEX === 'female' ? PRIVATE.bodyFemale : PRIVATE.bodyMale, home: () => goRegion('whole'),
    loading: (on, text) => { $('#loading').classList.toggle('done', !on); if (text) $('#loading-text').textContent = text; } });
  buildExerciseMenu();
  if (EXPAGE) await exMode.idle();
  if (qs.has('ex') && BODY_ANIMS[qs.get('ex')]) await exMode.start(qs.get('ex'), { autoplay: !qs.has('paused') });
  window.__body = { SEX, exMode, BODY_TONE, modesty, packs, select, setSystem, camera, controls, flyTo, goRegion };
  window.__ready = { loadMs: Math.round(performance.now() - t0) };
  requestAnimationFrame(loop);
  // warm the muscles in the background so the first toggle is quick
  if (!qs.has('nowarm')) setTimeout(() => loadPack('muscles'), 1500);
})();

mountChat({ extraContext: () => [bone.value() ? `Bone health meter: ${stageOf(bone.value()).name} (illustrative T-score about ${tScoreOf(bone.value()).toFixed(1)}).` : ''] });
