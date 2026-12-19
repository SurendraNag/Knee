// Builds public/figure/athlete.glb: the realistic athletic figure for the Exercises page (Suri, Dec 19 2026), made by Suri
// in Meshy (image to 3D) and fitted onto the whole-body rig (src/body-rig.js), so it moves with the same exercise poses.
//
// What it does:
// 1. reads Meshy's GLB (1M triangles, 3 textures) and simplifies it to about 120k triangles;
// 2. scales it to the whole-body model's height (1.73 m) with the feet on the floor (metres, +X left, +Y up, +Z front);
// 3. "unposes" it: Meshy's figure stands with the arms out about 40 degrees, palms toward the body and the legs turned a
//    little; FIT below is that stance as rig pose values (found by matching the posed whole-body skin to the figure's
//    surface). Each vertex is bound to the rig in that stance and moved back by the inverse of its segment's matrices,
//    so the figure ends up in the rig's own rest stance (the stance of the whole-body model, arms lengthened 2.5 cm);
// 4. keeps the binding made in Meshy's stance (_SEG), resizes the textures (colour and normal map 2048 px, the metal/roughness map is left out) and writes the GLB with
//    meshopt compression.
//
// Run (the tools are not in package.json, so the Cloudflare build stays light):
//   npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer
//   node scripts/build-figure.mjs path/to/Meshy_AI_Athletic_Male_Figure.glb
// Needs Python 3 with Pillow for the textures.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { buildBodyRig, lengthenArms, lengthenedRig, poseMatrices, BODY_REST, NSEG } from '../src/body-rig.js';

const SRC = process.argv[2];
if (!SRC) { console.error('usage: node scripts/build-figure.mjs <meshy.glb>'); process.exit(1); }
const OUT = path.resolve('public/figure/athlete.glb'), RATIO = 0.25, HEIGHT = 1.7297, TEX = 2048;
// Meshy's stance in rig pose values (degrees; sa from straight down, fp 0 = palms forward)
const FIT = { sfR: -3, saR: 40.2, efR: 3, fpR: 95, wfR: -9, hfR: -0.5, haR: 4.5, hrR: -15, kfR: -0.2, afR: -1.2,
  sfL: -3.8, saL: 40.2, efL: 4.5, fpL: 95, wfL: -9.8, haL: 4.5, hrL: -15, kfL: 0.8, afL: -0.8 };

// ---------- the rig, from the whole-body skeleton ----------
function decodePack(id) {
  const dir = path.resolve('public/body'), man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const info = man.packs.find((p) => p.id === id);
  let buf = fs.readFileSync(path.join(dir, info.file)); if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), q = new Uint16Array(ab, info.layout.pos, info.nv * 3), W = new Float32Array(info.nv * 3);
  for (let i = 0; i < W.length; i++) W[i] = info.min[i % 3] + q[i] / 65535 * (info.max[i % 3] - info.min[i % 3]);
  return { info, world: W };
}
const rig = buildBodyRig(decodePack('skeleton'));
lengthenArms(rig, 0.025);
const base = lengthenedRig(rig); // the figure is bound with the lengthened arms (no arm shift at run time)
const R2D = 180 / Math.PI, ident = { ...BODY_REST };
for (const s of ['R', 'L']) Object.assign(ident, { [`sa${s}`]: rig.alpha[s] * R2D, [`fp${s}`]: 0, [`fc${s}`]: 0, [`ft${s}`]: 0 });
const M = poseMatrices(rig, { ...ident, ...FIT }, null).map((m) => m.clone());
const posedRig = {
  J: rig.J.map((j, s) => j.clone().applyMatrix4(M[s])),
  caps: base.caps.map((cs, s) => cs.map((c) => ({ a: c.a.clone().applyMatrix4(M[s]), b: c.b.clone().applyMatrix4(M[s]), r: c.r }))),
  axis: rig.axis.map((ax, s) => ax.clone().transformDirection(M[s])),
};

// ---------- the figure ----------
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(SRC);
await doc.transform(weld({}), simplify({ simplifier: MeshoptSimplifier, ratio: RATIO, error: 0.002 }), dedup(), prune());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const pos = prim.getAttribute('POSITION'), nrm = prim.getAttribute('NORMAL'), P = pos.getArray().slice(), N = nrm.getArray().slice();
let ymin = Infinity, ymax = -Infinity; for (let i = 1; i < P.length; i += 3) { ymin = Math.min(ymin, P[i]); ymax = Math.max(ymax, P[i]); }
const sc = HEIGHT / (ymax - ymin);
for (let i = 0; i < P.length; i += 3) { P[i] *= sc; P[i + 1] = (P[i + 1] - ymin) * sc; P[i + 2] *= sc; }
// bind in Meshy's stance, then move each vertex back to the rest stance
const Q = P.slice(); // in Meshy's stance
// binding by smoothed weights: each point first follows its nearest body segment outright (clean in Meshy's stance, where
// the arms are clear of the chest and the hands clear of the thighs), then the weights are spread over the skin surface,
// so every joint gets a smooth blend as wide as the skin around it (wide at the shoulder and hip, narrow at the fingers).
// The two largest weights are kept (aSeg: segment a, segment b, share of b). This replaced bindPack's rules, whose
// shoulder blend left a loose sheet of side-chest skin under a raised arm (Suri, Dec 19: "distorted").
const SMOOTH_ITERS = 80;
function smoothBind(P, R, I) {
  const nv = P.length / 3, rep = new Int32Array(nv), first = new Map();
  for (let i = 0; i < nv; i++) { const k = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`; if (!first.has(k)) first.set(k, i); rep[i] = first.get(k); }
  const side = (s) => ((s >= 4 && s <= 8) || (s >= 14 && s <= 16) ? -1 : (s >= 9 && s <= 13) || s >= 17 ? 1 : 0);
  const capD = (x, y, z, c) => { const ax = c.b.x - c.a.x, ay = c.b.y - c.a.y, az = c.b.z - c.a.z, ll = ax * ax + ay * ay + az * az; let t = ll > 1e-12 ? ((x - c.a.x) * ax + (y - c.a.y) * ay + (z - c.a.z) * az) / ll : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - c.a.x - ax * t, y - c.a.y - ay * t, z - c.a.z - az * t); };
  let W = new Float32Array(nv * NSEG);
  for (let i = 0; i < nv; i++) {
    if (rep[i] !== i) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let best = 0, bd = Infinity;
    for (let s = 0; s < NSEG; s++) { const sd = side(s); if (sd && sd * x < 0.012) continue; for (const c of R.caps[s]) { const d = capD(x, y, z, c) / c.r; if (d < bd) { bd = d; best = s; } } }
    W[i * NSEG + best] = 1;
  }
  const adj = Array.from({ length: nv }, () => []);
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = rep[I[t + k]], b = rep[I[t + (k + 1) % 3]]; if (a !== b) { adj[a].push(b); adj[b].push(a); } }
  let W2 = new Float32Array(W.length);
  for (let it = 0; it < SMOOTH_ITERS; it++) {
    for (let i = 0; i < nv; i++) {
      if (rep[i] !== i) continue; const o = i * NSEG, nb = adj[i], k = 1 / (nb.length + 1);
      for (let s = 0; s < NSEG; s++) { let v = W[o + s]; for (const j of nb) v += W[j * NSEG + s]; W2[o + s] = v * k; }
    }
    [W, W2] = [W2, W];
  }
  const out = new Uint8Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    const o = rep[i] * NSEG; let a = 0, b = 0, wa = -1, wb = -1;
    for (let s = 0; s < NSEG; s++) { const w = W[o + s]; if (w > wa) { b = a; wb = wa; a = s; wa = w; } else if (w > wb) { b = s; wb = w; } }
    const f = wb > 0 ? wb / (wa + wb) : 0;
    out[i * 4] = a; out[i * 4 + 1] = f > 0.004 ? b : a; out[i * 4 + 2] = Math.round(f * 255);
  }
  return out;
}
const seg = smoothBind(P, posedRig, prim.getIndices().getArray());
const inv = M.map((m) => m.clone().invert()), inv3 = inv.map((m) => new THREE.Matrix3().setFromMatrix4(m));
const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), na = new THREE.Vector3(), nb = new THREE.Vector3();
for (let i = 0; i < P.length / 3; i++) {
  const sa = seg[i * 4], sb = seg[i * 4 + 1], f = seg[i * 4 + 2] / 255;
  v.fromArray(P, i * 3); a.copy(v).applyMatrix4(inv[sa]); b.copy(v).applyMatrix4(inv[sb]); a.lerp(b, f).toArray(P, i * 3);
  n.fromArray(N, i * 3); na.copy(n).applyMatrix3(inv3[sa]); nb.copy(n).applyMatrix3(inv3[sb]); na.lerp(nb, f).normalize().toArray(N, i * 3);
}
// mend tears: where a seam between two segments made skin edges much longer than in Meshy's stance (the crotch, the back
// of the armpit), the move is smoothed out over the neighbouring skin (the move, not the shape, so the detail stays).
// Points at the same place (the two sides of a texture seam) are mended as one, so seams do not open.
{
  const I = prim.getIndices().getArray(), nv = P.length / 3, rep = new Int32Array(nv), first = new Map();
  for (let i = 0; i < nv; i++) { const k = `${Math.round(Q[i * 3] * 1e5)},${Math.round(Q[i * 3 + 1] * 1e5)},${Math.round(Q[i * 3 + 2] * 1e5)}`; if (!first.has(k)) first.set(k, i); rep[i] = first.get(k); }
  const adj = Array.from({ length: nv }, () => new Set());
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = rep[I[t + k]], b = rep[I[t + (k + 1) % 3]]; if (a !== b) { adj[a].add(b); adj[b].add(a); } }
  const len = (A, i, j) => Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2]);
  const region = new Set();
  for (let i = 0; i < nv; i++) if (rep[i] === i) for (const j of adj[i]) if (len(P, i, j) > len(Q, i, j) * 1.6 && len(P, i, j) > 0.004) region.add(i);
  for (let ring = 0; ring < 6; ring++) for (const i of [...region]) for (const j of adj[i]) region.add(j);
  const Dm = new Float32Array(P.length); for (let i = 0; i < P.length; i++) Dm[i] = P[i] - Q[i];
  const list = [...region];
  for (let it = 0; it < 60; it++) for (const i of list) {
    let x = 0, y = 0, z = 0, c = 0; for (const j of adj[i]) { x += Dm[j * 3]; y += Dm[j * 3 + 1]; z += Dm[j * 3 + 2]; c++; }
    if (c) { Dm[i * 3] = x / c; Dm[i * 3 + 1] = y / c; Dm[i * 3 + 2] = z / c; }
  }
  for (let i = 0; i < nv; i++) { const r = rep[i]; if (region.has(r)) for (let k = 0; k < 3; k++) P[i * 3 + k] = Q[i * 3 + k] + Dm[r * 3 + k]; }
  // seam copies: same place, same binding
  for (let i = 0; i < nv; i++) { const r = rep[i]; if (r !== i) for (let k = 0; k < 4; k++) seg[i * 4 + k] = seg[r * 4 + k]; }
  console.log(`mended ${list.length} vertices`);
}
pos.setArray(P); nrm.setArray(N);
// the binding is kept with the figure (custom attribute _SEG: segment a, segment b, blend 0-255): made in Meshy's stance,
// where the hands hang clear of the thighs and the arms clear of the chest, so no hand point is taken for a thigh point
// (binding in the rest stance glued fingers to the thighs). Rebuild the figure when the rig (body-rig.js) changes.
prim.setAttribute('_SEG', doc.createAccessor('seg').setType('VEC4').setArray(seg).setBuffer(doc.getRoot().listBuffers()[0]));
if (process.env.FIGURE_DIAG) { // edges that got much longer when unposed (binding mistakes)
  const I = prim.getIndices().getArray(), P0 = prim.getAttribute('POSITION'), bad = [];
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
    const i = I[t + k], j = I[t + (k + 1) % 3], l1 = Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]), l0 = Math.hypot(Q[i * 3] - Q[j * 3], Q[i * 3 + 1] - Q[j * 3 + 1], Q[i * 3 + 2] - Q[j * 3 + 2]);
    if (l1 > l0 * 2.5 && l1 > 0.01) bad.push([i, j, l0, l1]);
  }
  console.log('stretched edges', bad.length);
  const cl = new Map(); for (const [i] of bad) { const k = [Q[i*3],Q[i*3+1],Q[i*3+2]].map((x) => Math.round(x * 10) / 10).join(','); cl.set(k, (cl.get(k) || 0) + 1); }
  console.log([...cl].sort((a, b) => b[1] - a[1]).slice(0, 20));
  for (const [i, j, l0, l1] of bad.slice(0, 0)) console.log(i, j, 'posed', [Q[i*3],Q[i*3+1],Q[i*3+2]].map(x=>x.toFixed(3)).join(','), 'segs', seg[i*4], seg[i*4+1], seg[i*4+2], '|', seg[j*4], seg[j*4+1], seg[j*4+2], l0.toFixed(3), '->', l1.toFixed(3));
}
console.log(`figure: ${P.length / 3} vertices, ${prim.getIndices().getCount() / 3} triangles, scale ${sc.toFixed(4)}, ${NSEG} segments`);

// ---------- textures ----------
const mat = prim.getMaterial(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'figure-'));
function resize(tex, name, q) {
  const f = path.join(tmp, name); fs.writeFileSync(f, tex.getImage());
  execFileSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert('RGB')\nim=im.resize((${TEX},${TEX}),Image.LANCZOS) if im.width>${TEX} else im\nim.save(sys.argv[2],quality=${q})`, f, f + '.jpg']);
  tex.setImage(fs.readFileSync(f + '.jpg')).setMimeType('image/jpeg');
}
resize(mat.getBaseColorTexture(), 'color', 86);
resize(mat.getNormalTexture(), 'normal', 92);
const mr = mat.getMetallicRoughnessTexture(); mat.setMetallicRoughnessTexture(null); mr?.dispose();
mat.setMetallicFactor(0).setRoughnessFactor(0.62).setDoubleSided(false).setName('figure-skin');
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
await io.write(OUT, doc);
console.log(`wrote ${OUT} (${(fs.statSync(OUT).size / 1048576).toFixed(1)} MB)`);
