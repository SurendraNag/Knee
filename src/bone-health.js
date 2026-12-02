// Bone health meter: one slider from healthy bone to severe osteoporosis.
// Illustrative only (education): the 3D bones get paler and porous, and at the severe end some vertebrae
// collapse into wedges. A magnified "inside the bone" picture shows the inner mesh (trabeculae) thinning
// and breaking and the outer shell (cortex) getting thinner. Doctor-review items are listed in the README.
import * as THREE from 'three';

// One shared value for every bone material on the page: 0 = healthy, 1 = severe osteoporosis.
export const BONE_LOSS = { value: 0 };

// Stages on the 0..100 slider. T-scores are the usual DXA cut-offs (WHO): -1 and -2.5.
export const STAGES = [
  { from: 0, key: 'healthy', name: 'Healthy bone', color: '#3fb27f',
    text: 'A thick outer shell and a dense inner mesh of bony struts. Healthy bone bends a little under load and does not break easily.' },
  { from: 20, key: 'osteopenia', name: 'Low bone mass (osteopenia)', color: '#d8b13a',
    text: 'The bone is thinner than at its peak. The inner struts get thinner, but most are still joined up. There are no symptoms; it is found on a bone density (DXA) scan.' },
  { from: 50, key: 'osteoporosis', name: 'Osteoporosis', color: '#e07b39',
    text: 'Holes in the inner mesh grow, struts break and the outer shell thins. A bone can break from a fall from standing height or less, most often the wrist, hip, spine or upper arm. There is usually no pain until a bone breaks.' },
  { from: 80, key: 'severe', name: 'Severe osteoporosis', color: '#e5484d',
    text: 'Very weak bone, often with breaks already. Vertebrae can collapse into wedge shapes (compression fractures), giving back pain, loss of height and a rounded, stooped back.' },
];
export function stageOf(v) { let s = STAGES[0]; for (const x of STAGES) if (v >= x.from) s = x; return s; }
// slider 0..100 -> an illustrative DXA T-score (0 -> +0.5, 20 -> -1.0, 50 -> -2.5, 100 -> -4.0)
export function tScoreOf(v) {
  const pts = [[0, 0.5], [20, -1], [50, -2.5], [100, -4]];
  for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, ta] = pts[i - 1], [b, tb] = pts[i]; return ta + ((v - a) / (b - a)) * (tb - ta); }
  return -4;
}
const fmtT = (t) => (t >= 0 ? '+' : '−') + Math.abs(t).toFixed(1);

// ---------- 3D: porous, paler bone (shader patch) ----------
const BH_COMMON = /* glsl */ `
uniform float uBoneLoss; uniform float uBHScale; uniform float uBHMark; varying vec3 vBH;
vec3 bhHash3(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
// distance to the nearest random point in a 3D cell grid, and a random number for that point
vec2 bhCell(vec3 x){ vec3 i = floor(x), f = fract(x); float d = 8.0, id = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int w = -1; w <= 1; w++) {
    vec3 g = vec3(float(w), float(y), float(z)); vec3 o = bhHash3(i + g); vec3 r = g + o * 0.8 - f; float dd = dot(r, r);
    if (dd < d) { d = dd; id = o.z; } }
  return vec2(sqrt(d), id); }
// how much of this spot is a pore (0..1): more and bigger holes as bone is lost
float bhPores(vec3 q, float loss, float density, float size){
  vec2 c = bhCell(q);
  float on = step(c.y, density * loss);
  float r = size * (0.45 + 0.75 * loss) * (0.6 + 0.8 * fract(c.y * 17.0));
  float px = length(fwidth(q));
  float hole = on * (1.0 - smoothstep(r - px, r + px, c.x));
  // far away a pore is smaller than a pixel: fade to the average darkening instead of flickering dots
  float far = smoothstep(0.25, 0.6, px);
  return mix(hole, density * loss * r * r * 2.2, far);
}`;

// Patch a bone material. `world`: take positions in world space (the body page scales its meshes);
// `unit`: model units per centimetre (1 for the region pages in cm, 0.01 for the body page in metres).
export function patchBoneHealth(mat, { world = false, unit = 1, boneOnly = null } = {}) {
  const uni = { uBoneLoss: BONE_LOSS, uBHScale: { value: 3.6 / unit }, uBHMark: { value: 0 } };
  mat.userData.boneHealth = uni;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvBH = ${world ? '(modelMatrix * vec4(position, 1.0)).xyz' : 'position'};`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + BH_COMMON)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float bhOn = ${boneOnly || '1.0'};
          float L = uBoneLoss * bhOn;
          if (L > 0.001) {
            vec3 q = vBH * uBHScale;
            float p1 = bhPores(q, L, 0.9, 0.26);
            float p2 = bhPores(q * 0.55 + 5.3, smoothstep(0.3, 1.0, L), 0.5, 0.2);
            float pore = clamp(p1 + p2, 0.0, 1.0);
            // patchy, moth-eaten look: blotches where the bone is thinnest
            float blot = smoothstep(0.25, 0.75, bhCell(q * 0.11 + 2.0).x);
            // paler, chalkier, slightly grey bone
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * vec3(1.02, 1.0, 0.94) * 1.08, 0.6 * L);
            diffuseColor.rgb *= 1.0 - 0.28 * L * blot;
            // pores: dark, warm holes (marrow showing through)
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.10, 0.07), pore * 0.92);
          }
          // collapsed (wedge) vertebra: orange tint
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.45, 0.2), 0.45 * uBHMark);
        }`);
  };
  const prevKey = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => `${prevKey}-bh${world ? 'w' : ''}${boneOnly ? 'b' : ''}`;
  mat.needsUpdate = true;
  return uni;
}

// ---------- 3D: wedge compression of vertebrae at the severe end ----------
// Which vertebrae collapse and by how much of the front height (classic osteoporotic levels: mid-chest and T12-L1)
// (not two neighbours, so each disc only follows one collapsed vertebra)
export const WEDGES = { t7: 0.3, t12: 0.45, l2: 0.32 };
export const wedgeAmount = (v) => THREE.MathUtils.smoothstep(v / 100, 0.78, 1.0);

// Collapse the front of some vertebrae (the vertebral body) toward its middle, along the spine's own axis; the bony arch
// behind stays. The discs above and below follow the moved endplates so no gap opens.
// verts: [{ arr, start, count, s: [sx, sy, sz] stored-to-model scale, amount, up: [x, y, z] }]
// discs: [{ arr, start, count, s, refs: [{ v: index in verts, side: 1 (disc above it) | -1 (disc below it) }] }]
// Returns apply(k), k 0..1; positions are always rebuilt from the originals.
export function makeCollapse({ verts, discs = [] }) {
  const V = new THREE.Vector3();
  const load = (o) => { const n = o.count, out = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) out[i * 3 + a] = o.arr[(o.start + i) * 3 + a] * o.s[a]; return out; };
  const store = (o, i, x, y, z) => { const b = (o.start + i) * 3; o.arr[b] = x / o.s[0]; o.arr[b + 1] = y / o.s[1]; o.arr[b + 2] = z / o.s[2]; };
  const W = verts.map((o) => {
    const P = load(o), n = o.count, up = new THREE.Vector3(...o.up).normalize();
    const f = new THREE.Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize();
    const c = new THREE.Vector3(); for (let i = 0; i < n; i++) c.add(V.fromArray(P, i * 3)); c.divideScalar(n);
    let dmin = Infinity, dmax = -Infinity;
    for (let i = 0; i < n; i++) { const d = V.fromArray(P, i * 3).sub(c).dot(f); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); }
    const D = dmax - dmin, d0 = dmax - 0.42 * D; // the body is roughly the front 40 % of the depth
    let hlo = Infinity, hhi = -Infinity;
    for (let i = 0; i < n; i++) { V.fromArray(P, i * 3).sub(c); if (V.dot(f) > d0) { const h = V.dot(up); hlo = Math.min(hlo, h); hhi = Math.max(hhi, h); } }
    const hc = (hlo + hhi) / 2;
    const wOf = (d) => THREE.MathUtils.clamp((d - d0) / (dmax - d0), 0, 1);
    const reach = (d) => THREE.MathUtils.smoothstep(d, d0 - 0.12 * D, d0 + 0.05 * D);
    return { o, P, up, f, c, D, d0, hlo, hhi, hc, wOf, reach };
  });
  const DS = discs.map((o) => ({ o, P: load(o) }));
  return (k) => {
    for (const w of W) {
      const { o, P, up, f, c, hc } = w;
      for (let i = 0; i < o.count; i++) {
        V.fromArray(P, i * 3); const r = V.clone().sub(c), d = r.dot(f), h = r.dot(up);
        const s = o.amount * k * w.reach(d) * (0.35 + 0.65 * w.wOf(d));
        V.addScaledVector(up, (hc - h) * s);
        store(o, i, V.x, V.y, V.z);
      }
    }
    for (const { o, P } of DS) {
      for (let i = 0; i < o.count; i++) {
        V.fromArray(P, i * 3);
        const base = V.clone();
        for (const { v, side } of o.refs) {
          const w = W[v]; const r = base.clone().sub(w.c), d = r.dot(w.f), h = r.dot(w.up);
          const s = w.o.amount * k * w.reach(d) * (0.35 + 0.65 * w.wOf(d));
          const T = 0.9; // disc thickness in model units (cm), roughly
          if (side > 0) { const wt = THREE.MathUtils.clamp(1 - (h - w.hhi) / (T * w.o.cm), 0, 1); V.addScaledVector(w.up, -(w.hhi - w.hc) * s * wt); }
          else { const wt = THREE.MathUtils.clamp(1 - (w.hlo - h) / (T * w.o.cm), 0, 1); V.addScaledVector(w.up, (w.hc - w.hlo) * s * wt); }
        }
        store(o, i, V.x, V.y, V.z);
      }
    }
  };
}
// vertebra ids in order, and the disc between two neighbours (as named on the region pages)
export const SPINE_ORDER = ['c7', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11', 't12', 'l1', 'l2', 'l3', 'l4', 'l5'];

// ---------- UI: the meter card ----------
// mount({ host, side, onChange(v), getPage }): returns { open(), close(), set(v), value() }
export function mountBoneHealth({ side = 'left', onChange, note = '', spine = true } = {}) {
  const card = document.createElement('section');
  card.id = 'bone-card'; card.className = `bone-card hidden ${side === 'right' ? 'at-right' : ''}`;
  card.setAttribute('aria-label', 'Bone health');
  card.innerHTML = `
    <div class="bh-head"><b>Bone health</b><span class="bh-t" title="Illustrative bone density (DXA) T-score for this point on the meter"></span>
      <button class="close" aria-label="Close">×</button></div>
    <div class="bh-meter">
      <input type="range" min="0" max="100" step="1" value="0" aria-label="Bone health, from healthy to severe osteoporosis" />
      <div class="bh-ticks" aria-hidden="true"><span>Healthy</span><span>Osteopenia</span><span>Osteoporosis</span><span>Severe</span></div>
    </div>
    <div class="bh-body">
      <figure class="bh-fig"><canvas width="240" height="200" aria-label="Inside the bone, magnified"></canvas><figcaption>Inside the bone, magnified: outer shell on top, inner mesh below</figcaption></figure>
      <div class="bh-text"><div class="bh-stage"></div><p class="bh-what"></p></div>
    </div>
    <p class="bh-extra"></p>
    <p class="bh-note">Illustration for education, not a diagnosis. Bone density is measured with a DXA scan.${note ? ' ' + note : ''}</p>`;
  document.getElementById('app').appendChild(card);
  const range = card.querySelector('input'), cv = card.querySelector('canvas');
  const net = makeNetwork();
  let v = 0;
  function render() {
    const s = stageOf(v);
    card.style.setProperty('--bh', s.color);
    card.querySelector('.bh-stage').textContent = s.name;
    card.querySelector('.bh-what').textContent = s.text;
    card.querySelector('.bh-t').textContent = `T-score about ${fmtT(tScoreOf(v))}`;
    const extra = card.querySelector('.bh-extra');
    const w = wedgeAmount(v);
    extra.textContent = spine && w > 0.02 ? 'Shown on the spine: T7, T12 and L2 have collapsed at the front into wedge shapes (orange). Several of these can take 4 cm (1.5 inches) or more off a person\'s height.' : '';
    extra.hidden = !extra.textContent;
    drawInside(cv, net, v / 100);
    range.value = String(v);
    range.style.setProperty('--pct', `${v}%`);
  }
  range.addEventListener('input', () => { v = Number(range.value); render(); onChange?.(v); });
  card.querySelector('.close').addEventListener('click', () => api.close());
  const api = {
    el: card,
    open() { card.classList.remove('hidden'); render(); document.documentElement.classList.add('bh-open'); },
    close() { card.classList.add('hidden'); document.documentElement.classList.remove('bh-open'); onClose?.(); },
    isOpen: () => !card.classList.contains('hidden'),
    set(nv, { silent = false } = {}) { v = Math.max(0, Math.min(100, Math.round(Number(nv) || 0))); render(); if (!silent) onChange?.(v); },
    value: () => v,
    label: () => (v === 0 ? 'Bone health' : `Bone: ${stageOf(v).name.replace(/ \(.*\)/, '')}`),
  };
  let onClose = null; api.onClose = (f) => { onClose = f; };
  render();
  return api;
}

// A fixed random network of struts for the magnified picture (same every time, so the change is the only thing that moves)
function makeNetwork() {
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = [], W = 240, H = 200, top = 34, nx = 8, ny = 6;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pts.push([(i + 0.5 + (rnd() - 0.5) * 0.8) * (W / nx), top + 8 + (j + 0.5 + (rnd() - 0.5) * 0.8) * ((H - top - 8) / ny)]);
  const edges = [];
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
    const dx = pts[a][0] - pts[b][0], dy = pts[a][1] - pts[b][1], d = Math.hypot(dx, dy);
    if (d < 40) edges.push({ a, b, keep: rnd(), thin: 0.7 + rnd() * 0.6 });
  }
  // struts to the shell
  for (let i = 0; i < nx; i++) edges.push({ a: i, top: true, keep: rnd(), thin: 0.8 + rnd() * 0.4 });
  const holes = Array.from({ length: 14 }, () => ({ x: rnd() * W, y: 6 + rnd() * 20, r: 1 + rnd() * 2.5, k: rnd() }));
  return { pts, edges, holes, W, H, top };
}
function drawInside(cv, net, L) {
  const g = cv.getContext('2d'), { W, H, top } = net;
  g.clearRect(0, 0, W, H);
  // marrow: the space between struts
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#6b2f27'); bg.addColorStop(1, '#4a1f1b');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // fat replaces marrow as bone is lost: yellowish blobs
  if (L > 0.3) { g.fillStyle = `rgba(214, 170, 90, ${0.25 * (L - 0.3)})`; g.fillRect(0, top, W, H - top); }
  const bone = `rgb(${236 - 20 * L}, ${226 - 18 * L}, ${204 - 8 * L})`;
  g.lineCap = 'round'; g.strokeStyle = bone; g.fillStyle = bone;
  const width = 8.5 * (1 - 0.72 * L);
  for (const e of net.edges) {
    // struts break: the thinnest ones go first
    if (e.keep < L * 0.62) {
      if (e.keep > L * 0.62 - 0.12 && !e.top) { // a just-broken strut: two stubs
        const p = net.pts[e.a], q = net.pts[e.b];
        g.lineWidth = Math.max(1, width * e.thin * 0.7);
        g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + (q[0] - p[0]) * 0.3, p[1] + (q[1] - p[1]) * 0.3);
        g.moveTo(q[0], q[1]); g.lineTo(q[0] + (p[0] - q[0]) * 0.3, q[1] + (p[1] - q[1]) * 0.3); g.stroke();
      }
      continue;
    }
    g.lineWidth = Math.max(1.2, width * e.thin);
    const p = net.pts[e.a], q = e.top ? [p[0] + 3, 10] : net.pts[e.b];
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
  }
  // joints between struts
  for (const p of net.pts) { g.beginPath(); g.arc(p[0], p[1], Math.max(1, width * 0.55), 0, Math.PI * 2); g.fill(); }
  // the outer shell (cortex) on top, getting thinner and porous
  const th = 30 * (1 - 0.6 * L);
  g.fillRect(0, 0, W, th);
  g.fillStyle = '#4a1f1b';
  for (const h of net.holes) if (h.k < L * 1.2) { g.beginPath(); g.ellipse(h.x, Math.min(h.y, th - 3), h.r * (0.6 + L), h.r * 0.7 * (0.6 + L), 0, 0, Math.PI * 2); g.fill(); }
}
