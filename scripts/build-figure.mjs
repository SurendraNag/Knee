// Builds public/figure/athlete.glb: the realistic athletic figure for the Exercises page (Suri, Dec 19 2026), made by Suri
// in Meshy (image to 3D) and fitted onto the whole-body rig (src/body-rig.js), so it moves with the same exercise poses.
//
// What it does:
// 1. reads Meshy's GLB (1M triangles, 3 textures) and simplifies it to about 250k triangles, keeping colour edges;
// 2. scales it to the whole-body model's height (1.73 m) with the feet on the floor (metres, +X left, +Y up, +Z front);
// 3. "unposes" it: Meshy's figure stands with the arms out about 40 degrees, palms toward the body and the legs turned a
//    little; FIT (src/figure-fit.js) is that stance as rig pose values (found by matching the posed whole-body skin to the figure's
//    surface). Each vertex is bound to the rig in that stance and moved back by the inverse of its segment's matrices,
//    so the figure ends up in the rig's own rest stance (the stance of the whole-body model, arms lengthened 2.5 cm);
// 4. keeps the binding made in Meshy's stance (_SEG, _SEGW), resizes the textures (colour and normal map 2048 px, the metal/roughness map is left out) and writes the GLB with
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
import { weld, compactPrimitive, dedup, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { buildBodyRig, lengthenArms, lengthenedRig, poseMatrices, BODY_REST, NSEG } from '../src/body-rig.js';
import { FIGURE_FIT, figureIdent } from '../src/figure-fit.js';

const SRC = process.argv[2];
if (!SRC) { console.error('usage: node scripts/build-figure.mjs <meshy.glb>'); process.exit(1); }
const OUT = path.resolve(process.env.FIGURE_OUT || "public/figure/athlete.glb"), RATIO = 0.25, HEIGHT = 1.7297, TEX = 2048;
const FIT = FIGURE_FIT; // Meshy's stance in rig pose values (src/figure-fit.js)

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
const ident = figureIdent(rig, BODY_REST);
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
await doc.transform(weld({}));
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
// simplified with the skin colour as an attribute (meshopt simplifyWithAttributes): plain simplifying slid points across
// the hem of the shorts and smeared skin colour onto it (a ragged pale edge, Suri Dec 24)
{
  const tex = prim.getMaterial().getBaseColorTexture(), tf = path.join(os.tmpdir(), `figure-col-${process.pid}`), CS = 512;
  fs.writeFileSync(tf, tex.getImage());
  execFileSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nopen(sys.argv[2],'wb').write(Image.open(sys.argv[1]).convert('RGB').resize((${CS},${CS}),Image.BOX).tobytes())`, tf, tf + '.rgb']);
  const rgb = fs.readFileSync(tf + '.rgb'), uv = prim.getAttribute('TEXCOORD_0').getArray(), Pp = prim.getAttribute('POSITION').getArray(), nv = Pp.length / 3;
  const col = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    const x = Math.min(CS - 1, Math.max(0, Math.floor((uv[i * 2] - Math.floor(uv[i * 2])) * CS))), y = Math.min(CS - 1, Math.max(0, Math.floor((uv[i * 2 + 1] - Math.floor(uv[i * 2 + 1])) * CS)));
    for (let c = 0; c < 3; c++) col[i * 3 + c] = rgb[(y * CS + x) * 3 + c] / 255;
  }
  const I0 = new Uint32Array(prim.getIndices().getArray());
  // points on a sharp colour edge (shorts against skin, the hairline) stay where they are
  // and so do points on a sharp fold (the hem's edge), whose long thin triangles shaded as a saw-tooth
  const Nn = prim.getAttribute('NORMAL').getArray(), att = new Float32Array(nv * 6);
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { att[i * 6 + c] = col[i * 3 + c]; att[i * 6 + 3 + c] = Nn[i * 3 + c]; }
  const lum = (i) => col[i * 3] * 0.3 + col[i * 3 + 1] * 0.59 + col[i * 3 + 2] * 0.11, lock = new Uint8Array(nv);
  const ndot = (a, b) => Nn[a * 3] * Nn[b * 3] + Nn[a * 3 + 1] * Nn[b * 3 + 1] + Nn[a * 3 + 2] * Nn[b * 3 + 2];
  for (let t = 0; t < I0.length; t += 3) for (let k = 0; k < 3; k++) { const a = I0[t + k], b = I0[t + (k + 1) % 3]; if (Math.abs(lum(a) - lum(b)) > 0.12 || ndot(a, b) < 0.5) { lock[a] = 1; lock[b] = 1; } }
  const [I1] = MeshoptSimplifier.simplifyWithAttributes(I0, new Float32Array(Pp), 3, att, 6, [1, 1, 1, 0.5, 0.5, 0.5], lock, Math.floor(I0.length * RATIO / 3) * 3, 0.002);
  console.log(`simplified: ${I1.length / 3} triangles (${lock.reduce((s, x) => s + x, 0)} points kept on colour edges and folds)`);
  prim.getIndices().setArray(I1);
  compactPrimitive(prim);
  fs.rmSync(tf, { force: true }); fs.rmSync(tf + '.rgb', { force: true });
}
await doc.transform(dedup(), prune());
const pos = prim.getAttribute('POSITION'), nrm = prim.getAttribute('NORMAL'), P = pos.getArray().slice(), N = nrm.getArray().slice();
let ymin = Infinity, ymax = -Infinity; for (let i = 1; i < P.length; i += 3) { ymin = Math.min(ymin, P[i]); ymax = Math.max(ymax, P[i]); }
const sc = HEIGHT / (ymax - ymin);
for (let i = 0; i < P.length; i += 3) { P[i] *= sc; P[i + 1] = (P[i + 1] - ymin) * sc; P[i + 2] *= sc; }
// bind in Meshy's stance, then move each vertex back to the rest stance
const Q = P.slice(); // in Meshy's stance
// binding (Dec 24 rewrite, Suri: "his face and body is not getting aligned", "across all the exercises"): each point first
// follows its nearest body segment outright (clean in Meshy's stance, where the arms are clear of the chest and the hands
// clear of the thighs), then the weights are blended over a fixed distance round each joint, measured in metres (not over
// the mesh, whose density differs: the dense face got almost no blend before). Up to four segments are kept per point
// (_SEG: segments, _SEGW: weights 0-255); keeping only two made small jumps where the two largest changed (ragged edges).
// The jaw and face were bound to the chest (the chest's capsule reaches up to C5): everything above the C5/C6 joint
// and no wider than the neck belongs to the head.
const PARENT = [-1, 0, 1, 2, 2, 4, 5, 6, 7, 2, 9, 10, 11, 12, 0, 14, 15, 0, 17, 18];
// half-width of the blend round the joint at the start of each segment (metres)
const BLEND = [0, 0.09, 0.1, 0.06, 0.12, 0.05, 0.03, 0.015, 0.01, 0.12, 0.05, 0.03, 0.015, 0.01, 0.08, 0.06, 0.04, 0.08, 0.06, 0.04];
for (const kv of (process.env.FIGURE_BLEND || '').split(',').filter(Boolean)) { const [k, w] = kv.split(':'); BLEND[+k] = +w; } // for trying widths
const KIDS = Array.from({ length: NSEG }, (_, s) => PARENT.map((p, c) => (p === s ? c : -1)).filter((c) => c >= 0));
// joints split by a plane: parent, child, how far from the child's axis a point may be, a band either side of the plane
// left to the capsules, and where the plane is along the child's axis (metres). The hips too: the shorts' legs were bound to the pelvis (bulky cloth is far from the
// thin thigh capsule), so a bent thigh came out through them (Suri, Dec 24: clams, sitting)
const HINGE = [[0, 14, 0.13, 0.02, -0.02], [0, 17, 0.13, 0.02, -0.02], [14, 15, 0.13], [17, 18, 0.13], [15, 16, 0.1], [18, 19, 0.1], [4, 5, 0.1], [9, 10, 0.1], [5, 6, 0.07], [10, 11, 0.07]];
const sideOf = (s) => ((s >= 4 && s <= 8) || (s >= 14 && s <= 16) ? -1 : (s >= 9 && s <= 13) || s >= 17 ? 1 : 0);
function jointBind(P, R) {
  const nv = P.length / 3, rep = new Int32Array(nv), first = new Map();
  for (let i = 0; i < nv; i++) { const k = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`; if (!first.has(k)) first.set(k, i); rep[i] = first.get(k); }
  const capD = (x, y, z, c) => { const ax = c.b.x - c.a.x, ay = c.b.y - c.a.y, az = c.b.z - c.a.z, ll = ax * ax + ay * ay + az * az; let t = ll > 1e-12 ? ((x - c.a.x) * ax + (y - c.a.y) * ay + (z - c.a.z) * az) / ll : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - c.a.x - ax * t, y - c.a.y - ay * t, z - c.a.z - az * t); };
  const lab = new Int8Array(nv).fill(-1), J3 = R.J[3], A3 = R.axis[3];
  for (let i = 0; i < nv; i++) {
    if (rep[i] !== i) continue;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let best = 0, bd = Infinity;
    for (let s = 0; s < NSEG; s++) { const sd = sideOf(s); if (sd && sd * x < 0.012) continue; for (const c of R.caps[s]) { const d = capD(x, y, z, c) / c.r; if (d < bd) { bd = d; best = s; } } }
    if (best === 2) { // the head: above C5/C6 and no wider than the neck (the jaw lies well in front of the spine)
      const t = (x - J3.x) * A3.x + (y - J3.y) * A3.y + (z - J3.z) * A3.z;
      if (t > 0.015 && Math.abs(x - J3.x) < 0.085) best = 3;
    }
    // knees, ankles, elbows and wrists: split by the plane through the joint across the limb (the thick thigh's capsule
    // took in the top of the calf, which then swung out in flaps when the knee bent)
    for (const [p, c, rmax, gap = 0, off = 0] of HINGE) {
      if (best !== p && best !== c) continue;
      if (sideOf(c) && sideOf(p) === 0 && sideOf(c) * x < 0.005) continue; // the hips: only on the thigh's own side
      const J = R.J[c], A = R.axis[c], dx = x - J.x, dy = y - J.y, dz = z - J.z, t = dx * A.x + dy * A.y + dz * A.z;
      if (Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t)) > rmax) continue;
      if (t > off + gap) best = c; else if (t < off - gap) best = p;
    }
    lab[i] = best;
  }
  // a grid of the points, for the blend
  const CELL = 0.03, key = (a, b, c) => ((a + 200) * 512 + (b + 200)) * 512 + (c + 200), grid = new Map(), uniq = [];
  for (let i = 0; i < nv; i++) if (rep[i] === i) { uniq.push(i); const k = key(Math.floor(P[i * 3] / CELL), Math.floor(P[i * 3 + 1] / CELL), Math.floor(P[i * 3 + 2] / CELL)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
  const idx = new Uint8Array(nv * 4), wt = new Uint8Array(nv * 4), acc = new Float64Array(NSEG);
  for (const i of uniq) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], L = lab[i], sd = sideOf(L);
    // the blend width: that of the nearest of this segment's joints (its own and its children's), relative to its width
    let rho = 0, bd = Infinity;
    for (const c of [L, ...KIDS[L]]) { if (!BLEND[c]) continue; const J = R.J[c], d = Math.hypot(x - J.x, y - J.y, z - J.z) / BLEND[c]; if (d < bd) { bd = d; rho = BLEND[c]; } }
    acc.fill(0);
    if (rho === 0 || bd > 4) acc[L] = 1;
    else {
      const r = Math.ceil(rho / CELL), gx = Math.floor(x / CELL), gy = Math.floor(y / CELL), gz = Math.floor(z / CELL), r2 = rho * rho;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
        const list = grid.get(key(gx + a, gy + b, gz + c)); if (!list) continue;
        for (const j of list) {
          const lj = lab[j], sj = sideOf(lj); if (sd && sj && sj !== sd) continue; // never across to the other arm or leg
          const d2 = (P[j * 3] - x) ** 2 + (P[j * 3 + 1] - y) ** 2 + (P[j * 3 + 2] - z) ** 2; if (d2 >= r2) continue;
          const k = 1 - d2 / r2; acc[lj] += k * k;
        }
      }
    }
    // the four largest, summing to 255
    const top = [...acc.keys()].filter((s) => acc[s] > 0).sort((p, q) => acc[q] - acc[p]).slice(0, 4);
    const sum = top.reduce((t, s) => t + acc[s], 0); let left = 255;
    top.forEach((s, k) => { idx[i * 4 + k] = s; const w = k === top.length - 1 ? left : Math.round(acc[s] / sum * 255); wt[i * 4 + k] = w; left -= w; });
    for (let k = top.length; k < 4; k++) idx[i * 4 + k] = top[0];
  }
  for (let i = 0; i < nv; i++) { const r = rep[i]; if (r !== i) for (let k = 0; k < 4; k++) { idx[i * 4 + k] = idx[r * 4 + k]; wt[i * 4 + k] = wt[r * 4 + k]; } }
  return { idx, wt };
}
// rigid matrix -> dual quaternion [qx,qy,qz,qw, dx,dy,dz,dw]; a point's blend of its segments, as the shader does it
const toDQ = (m) => { const q = new THREE.Quaternion().setFromRotationMatrix(m), e = m.elements, t = [e[12], e[13], e[14]];
  return [q.x, q.y, q.z, q.w, 0.5 * (t[0] * q.w + t[1] * q.z - t[2] * q.y), 0.5 * (-t[0] * q.z + t[1] * q.w + t[2] * q.x), 0.5 * (t[0] * q.y - t[1] * q.x + t[2] * q.w), -0.5 * (t[0] * q.x + t[1] * q.y + t[2] * q.z)]; };
function blendDQ(D, idx, wt, i) {
  const o = [0, 0, 0, 0, 0, 0, 0, 0], d0 = D[idx[i * 4]];
  for (let k = 0; k < 4; k++) {
    const w = wt[i * 4 + k] / 255; if (!w) continue; const d = D[idx[i * 4 + k]], sg = d[0] * d0[0] + d[1] * d0[1] + d[2] * d0[2] + d[3] * d0[3] < 0 ? -w : w;
    for (let c = 0; c < 8; c++) o[c] += d[c] * sg;
  }
  const l = Math.hypot(o[0], o[1], o[2], o[3]); for (let c = 0; c < 8; c++) o[c] /= l;
  // translation = 2 * (w_r * d.xyz - d_w * r.xyz + cross(r.xyz, d.xyz)), as in the shader
  const [rx, ry, rz, rw, dx, dy, dz, dw] = o;
  const t = new THREE.Vector3(2 * (rw * dx - dw * rx + (ry * dz - rz * dy)), 2 * (rw * dy - dw * ry + (rz * dx - rx * dz)), 2 * (rw * dz - dw * rz + (rx * dy - ry * dx)));
  return new THREE.Matrix4().compose(t, new THREE.Quaternion(rx, ry, rz, rw), new THREE.Vector3(1, 1, 1));
}
const { idx: segI, wt: segW } = jointBind(P, posedRig);
// unposed by the exact inverse of each point's dual-quaternion blend in Meshy's stance. As at run time (body-figure.js),
// the forearm's turn is spread along the forearm (none at the elbow, all of it at the wrist): turning the whole forearm
// wrung the elbow's skin
const DQ = M.map(toDQ), FORE = [5, 10], noTw = {}, smooth01 = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const twistAt = (s, deg) => { const J = rig.J[s], ax = rig.axis[s].clone().negate();
  return new THREE.Matrix4().makeTranslation(J.x, J.y, J.z).multiply(new THREE.Matrix4().makeRotationAxis(ax, THREE.MathUtils.degToRad(deg))).multiply(new THREE.Matrix4().makeTranslation(-J.x, -J.y, -J.z)); };
FORE.forEach((s, k) => { const deg = (k === 0 ? FIT.fpR : -FIT.fpL); noTw[s] = { deg, B: M[s].clone().multiply(twistAt(s, deg).invert()), len: rig.J[s + 1].distanceTo(rig.J[s]) }; noTw[s].Bi = noTw[s].B.clone().invert(); });
const v = new THREE.Vector3(), n = new THREE.Vector3(), mi = new THREE.Matrix4(), m3 = new THREE.Matrix3(), loc = new THREE.Vector3();
for (let i = 0; i < P.length / 3; i++) {
  let D = DQ;
  for (let k = 0; k < 4; k++) {
    const s = segI[i * 4 + k]; if (!noTw[s] || !segW[i * 4 + k]) continue;
    if (D === DQ) D = DQ.slice();
    const { deg, B, Bi, len } = noTw[s]; loc.fromArray(P, i * 3).applyMatrix4(Bi); // rest place along the forearm (the turn keeps it)
    const t = loc.sub(rig.J[s]).dot(rig.axis[s]) / len;
    D[s] = toDQ(B.clone().multiply(twistAt(s, deg * smooth01(t))));
  }
  mi.copy(blendDQ(D, segI, segW, i)).invert(); m3.setFromMatrix4(mi);
  v.fromArray(P, i * 3).applyMatrix4(mi).toArray(P, i * 3);
  n.fromArray(N, i * 3).applyMatrix3(m3).normalize().toArray(N, i * 3);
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
  for (let i = 0; i < nv; i++) { const r = rep[i]; if (r !== i) for (let k = 0; k < 4; k++) { segI[i * 4 + k] = segI[r * 4 + k]; segW[i * 4 + k] = segW[r * 4 + k]; } }
  console.log(`mended ${list.length} vertices`);
}
pos.setArray(P); nrm.setArray(N);
// the binding is kept with the figure (custom attributes _SEG: up to four segments, _SEGW: their weights 0-255): made in Meshy's stance,
// where the hands hang clear of the thighs and the arms clear of the chest, so no hand point is taken for a thigh point
// (binding in the rest stance glued fingers to the thighs). Rebuild the figure when the rig (body-rig.js) changes.
prim.setAttribute('_SEG', doc.createAccessor('seg').setType('VEC4').setArray(segI).setBuffer(doc.getRoot().listBuffers()[0]));
prim.setAttribute('_SEGW', doc.createAccessor('segw').setType('VEC4').setArray(segW).setBuffer(doc.getRoot().listBuffers()[0]));
if (process.env.FIGURE_DIAG) { // edges that got much longer when unposed (binding mistakes)
  const I = prim.getIndices().getArray(), P0 = prim.getAttribute('POSITION'), bad = [];
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
    const i = I[t + k], j = I[t + (k + 1) % 3], l1 = Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]), l0 = Math.hypot(Q[i * 3] - Q[j * 3], Q[i * 3 + 1] - Q[j * 3 + 1], Q[i * 3 + 2] - Q[j * 3 + 2]);
    if (l1 > l0 * 2.5 && l1 > 0.01) bad.push([i, j, l0, l1]);
  }
  console.log('stretched edges', bad.length);
  const cl = new Map(); for (const [i] of bad) { const k = [Q[i*3],Q[i*3+1],Q[i*3+2]].map((x) => Math.round(x * 10) / 10).join(','); cl.set(k, (cl.get(k) || 0) + 1); }
  console.log([...cl].sort((a, b) => b[1] - a[1]).slice(0, 20));
  for (const [i, j, l0, l1] of bad.slice(0, 0)) console.log(i, j, 'posed', [Q[i*3],Q[i*3+1],Q[i*3+2]].map(x=>x.toFixed(3)).join(','),  l0.toFixed(3), '->', l1.toFixed(3));
}
console.log(`figure: ${P.length / 3} vertices, ${prim.getIndices().getCount() / 3} triangles, scale ${sc.toFixed(4)}, ${NSEG} segments`);

// ---------- textures ----------
const mat = prim.getMaterial(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'figure-'));
// the turned-in edges under the shorts' leg hems are skin-coloured in Meshy's texture, a
// pale strip that showed as a hard white line wherever the hem faced the camera (Suri, Dec 24): painted the shorts' colour
const lips = [];
{
  const I = prim.getIndices().getArray(), uv = prim.getAttribute('TEXCOORD_0').getArray();
  const lip = (i) => { const y = P[i * 3 + 1], ny = N[i * 3 + 1], s = segI[i * 4];
    return y > 0.6 && y < 0.8 && ny < -0.45 && (s === 0 || s === 14 || s === 17); };
  for (let t = 0; t < I.length; t += 3) if (lip(I[t]) && lip(I[t + 1]) && lip(I[t + 2])) lips.push([0, 1, 2].flatMap((k) => [uv[I[t + k] * 2], uv[I[t + k] * 2 + 1]]));
  console.log(`shorts' edges painted: ${lips.length} triangles`);
}
function resize(tex, name, q, paint) {
  const f = path.join(tmp, name); fs.writeFileSync(f, tex.getImage());
  if (paint) fs.writeFileSync(f + '.tris', JSON.stringify(paint));
  execFileSync('python3', ['-I', '-c', `import sys, json, os
from PIL import Image, ImageDraw
im = Image.open(sys.argv[1]).convert('RGB')
if os.path.exists(sys.argv[1] + '.tris'):
    W, H = im.size; px = im.load(); dark = [px[x, y] for x in range(0, W, 7) for y in range(0, H, 7) if sum(px[x, y]) < 90]
    col = tuple(sorted(c[k] for c in dark)[len(dark) // 2] for k in range(3)) if dark else (30, 30, 32)
    d = ImageDraw.Draw(im)
    for t in json.load(open(sys.argv[1] + '.tris')):
        d.polygon([(t[0] * W, t[1] * H), (t[2] * W, t[3] * H), (t[4] * W, t[5] * H)], fill=col, outline=col)
im = im.resize((${TEX}, ${TEX}), Image.LANCZOS) if im.width > ${TEX} else im
im.save(sys.argv[2], quality=${q})`, f, f + '.jpg']);
  tex.setImage(fs.readFileSync(f + '.jpg')).setMimeType('image/jpeg');
}
resize(mat.getBaseColorTexture(), 'color', 86, lips);
resize(mat.getNormalTexture(), 'normal', 92);
const mr = mat.getMetallicRoughnessTexture(); mat.setMetallicRoughnessTexture(null); mr?.dispose();
mat.setMetallicFactor(0).setRoughnessFactor(0.62).setDoubleSided(false).setName('figure-skin');
await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
await io.write(OUT, doc);
console.log(`wrote ${OUT} (${(fs.statSync(OUT).size / 1048576).toFixed(1)} MB)`);
