// Fit how the pain map's whole body (metres, public/body) lines up with each region page (cm, public/<page>).
// Same bones in both models -> similarity transform (scale, rotation, shift) by least squares (Umeyama).
//   node scripts/fit-pain-maps.mjs   # prints the transforms to paste into src/pain-link.js
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { loadModel } from './check-attachments.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
function bodyParts() {
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/body/manifest.json'), 'utf8'));
  const info = man.packs.find((p) => p.id === 'skeleton');
  let buf = fs.readFileSync(path.join(ROOT, 'public/body', info.file)); if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const bin = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const q = new Uint16Array(bin, info.layout.pos, info.nv * 3), mn = info.min, mx = info.max;
  const out = {};
  for (const p of info.parts) {
    const pts = [];
    for (let v = p.v0; v < p.v0 + p.vc; v++) pts.push([0, 1, 2].map((a) => mn[a] + (q[v * 3 + a] / 65535) * (mx[a] - mn[a])));
    out[p.name] = pts;
  }
  return out;
}
const mean = (pts) => { const c = [0, 0, 0]; for (const p of pts) for (let a = 0; a < 3; a++) c[a] += p[a]; return c.map((v) => v / pts.length); };
function pageCentroid(m) { const pts = []; for (let i = 0; i < m.n; i++) pts.push([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]); return mean(pts); }
// sample both ends too (principal extremes along y) so long bones give 3 points each
function samples(pts) {
  const c = mean(pts); const ys = pts.map((p) => p[1]).sort((a, b) => a - b);
  const lo = ys[Math.floor(ys.length * 0.08)], hi = ys[Math.floor(ys.length * 0.92)];
  return [c, mean(pts.filter((p) => p[1] <= lo)), mean(pts.filter((p) => p[1] >= hi))];
}
// Umeyama: find s, R, t with dst ~ s R src + t
function umeyama(src, dst) {
  const n = src.length, ms = mean(src), md = mean(dst);
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let vs = 0;
  for (let k = 0; k < n; k++) { const a = src[k].map((v, i) => v - ms[i]), b = dst[k].map((v, i) => v - md[i]); vs += a[0] ** 2 + a[1] ** 2 + a[2] ** 2; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i][j] += b[i] * a[j] / n; }
  vs /= n;
  // polar decomposition of S via SVD (Jacobi on S^T S)
  const { U, sig, V } = svd3(S);
  const d = Math.sign(det(U) * det(V)) || 1; const D = [1, 1, d];
  const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) R[i][j] += U[i][k] * D[k] * V[j][k];
  const s = (sig[0] + sig[1] + sig[2] * d) / vs;
  const t = [0, 1, 2].map((i) => md[i] - s * (R[i][0] * ms[0] + R[i][1] * ms[1] + R[i][2] * ms[2]));
  return { s, R, t };
}
function det(M) { return M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]); }
function svd3(A) {
  // eigen of A^T A by Jacobi -> V, sig; U = A V / sig
  const AtA = [0, 1, 2].map((i) => [0, 1, 2].map((j) => A[0][i] * A[0][j] + A[1][i] * A[1][j] + A[2][i] * A[2][j]));
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], M = AtA.map((r) => r.slice());
  for (let it = 0; it < 60; it++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
    if (Math.abs(M[p][q]) < 1e-15) continue;
    const th = (M[q][q] - M[p][p]) / (2 * M[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
    for (let k = 0; k < 3; k++) { const mkp = M[k][p], mkq = M[k][q]; M[k][p] = c * mkp - s * mkq; M[k][q] = s * mkp + c * mkq; }
    for (let k = 0; k < 3; k++) { const mpk = M[p][k], mqk = M[q][k]; M[p][k] = c * mpk - s * mqk; M[q][k] = s * mpk + c * mqk; }
    for (let k = 0; k < 3; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
  }
  const ev = [0, 1, 2].map((i) => M[i][i]); const ord = [0, 1, 2].sort((a, b) => ev[b] - ev[a]);
  const Vs = [0, 1, 2].map((r) => ord.map((c) => V[r][c])), sig = ord.map((i) => Math.sqrt(Math.max(ev[i], 0)));
  const U = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let c = 0; c < 3; c++) { const col = [0, 1, 2].map((r) => (A[r][0] * Vs[0][c] + A[r][1] * Vs[1][c] + A[r][2] * Vs[2][c]) / (sig[c] || 1)); for (let r = 0; r < 3; r++) U[r][c] = col[r]; }
  if (sig[2] < 1e-9) { const a = [U[0][0], U[1][0], U[2][0]], b = [U[0][1], U[1][1], U[2][1]]; const x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; for (let r = 0; r < 3; r++) U[r][2] = x[r]; }
  return { U, sig, V: Vs };
}

const PAIRS = {
  leg: { dir: 'anatomy', map: { 'Right hip bone': 'hip_bone', 'Right femur': 'femur', 'Right patella': 'patella', 'Right tibia': 'tibia', 'Right fibula': 'fibula', 'Right talus': 'talus', 'Right calcaneus': 'calcaneus', 'Right first metatarsal bone': 'metatarsal_1', 'Navicular bone of right foot': 'navicular', 'Right cuboid bone': 'cuboid' } },
  hand: { dir: 'hand', map: { 'Right radius': 'radius', 'Right ulna': 'ulna', 'Right scaphoid': 'scaphoid', 'Right lunate': 'lunate', 'Right capitate': 'capitate', 'Right hamate': 'hamate', 'Right trapezium': 'trapezium', 'Right first metacarpal bone': 'metacarpal_1', 'Right second metacarpal bone': 'metacarpal_2', 'Right third metacarpal bone': 'metacarpal_3', 'Right fifth metacarpal bone': 'metacarpal_5' } },
  shoulder: { dir: 'shoulder', map: { 'Right clavicle': 'clavicle', 'Right scapula': 'scapula', 'Right humerus': 'humerus', 'Body of sternum': 'sternum' } },
  spine: { dir: 'spine', map: { Atlas: 'c1', Axis: 'c2', 'Fifth cervical vertebra': 'c5', 'Seventh cervical vertebra': 'c7', 'Fourth thoracic vertebra': 't4', 'Eighth thoracic vertebra': 't8', 'Twelfth thoracic vertebra': 't12', 'Second lumbar vertebra': 'l2', 'Fifth lumbar vertebra': 'l5', 'Right hip bone': 'right_hip_bone', 'Left hip bone': 'left_hip_bone', 'Body of sternum': 'sternum' } },
  head: { dir: 'head', map: { 'Frontal bone': 'frontal_bone', 'Occipital bone': 'occipital_bone', Mandible: 'mandible', 'Right zygomatic bone': 'right_zygomatic_bone', 'Left zygomatic bone': 'left_zygomatic_bone', Atlas: 'c1', Axis: 'c2', 'Right maxilla': 'maxilla' } },
};
const body = bodyParts();
const out = {};
for (const [page, { dir, map }] of Object.entries(PAIRS)) {
  const model = loadModel(dir); const src = [], dst = [];
  for (const [bn, pid] of Object.entries(map)) {
    if (!body[bn]) { console.error('no body part', bn); continue; } if (!model[pid]) { console.error('no page part', page, pid); continue; }
    const pp = []; const m = model[pid]; for (let i = 0; i < m.n; i++) pp.push([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]);
    const a = samples(body[bn]), b = samples(pp);
    src.push(a); dst.push(b);
  }
  // first pass on centres only, then add each bone's two ends, paired the way the first fit says they face
  const f0 = umeyama(src.map((a) => a[0]), dst.map((b) => b[0]));
  const ap = (f, p) => [0, 1, 2].map((i) => f.s * (f.R[i][0] * p[0] + f.R[i][1] * p[1] + f.R[i][2] * p[2]) + f.t[i]);
  const S = [], D = [];
  src.forEach((a, k) => { const b = dst[k]; S.push(a[0]); D.push(b[0]); const e1 = ap(f0, a[1]); const same = Math.hypot(...e1.map((v, i) => v - b[1][i])) < Math.hypot(...e1.map((v, i) => v - b[2][i])); S.push(a[1], a[2]); D.push(...(same ? [b[1], b[2]] : [b[2], b[1]])); });
  src.length = 0; dst.length = 0; src.push(...S); dst.push(...D);
  const f = umeyama(src, dst);
  let err = 0, worst = 0; src.forEach((p, k) => { const q = [0, 1, 2].map((i) => f.s * (f.R[i][0] * p[0] + f.R[i][1] * p[1] + f.R[i][2] * p[2]) + f.t[i]); const e = Math.hypot(...q.map((v, i) => v - dst[k][i])); err += e; worst = Math.max(worst, e); });
  console.error(page, 'scale', f.s.toFixed(2), 'mean err cm', (err / src.length).toFixed(2), 'worst', worst.toFixed(2));
  const r = (v) => Math.round(v * 1e4) / 1e4;
  out[page] = { s: r(f.s), R: f.R.map((row) => row.map(r)), t: f.t.map(r) };
}
console.log(JSON.stringify(out));
