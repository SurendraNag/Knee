// The realistic athletic figure for the Exercises page (Suri, Dec 19 2026): a textured body made by Suri in Meshy, already
// fitted to the whole-body rig's rest stance (scripts/build-figure.mjs). It moves with the same GPU skinning as the anatomy
// packs (body-rig.js), and the worked muscles glow on its skin: each skin point takes the colour of the worked muscle
// under it (nearest muscle point within a few centimetres).
// FOR REVIEW: the glow is where the muscle lies under the skin, drawn by distance, not an exact muscle outline.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { NSEG } from './body-rig.js';

const _q = new THREE.Quaternion();
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// glow reach: full colour within NEAR of the muscle, none beyond FAR (metres)
const NEAR = 0.02, FAR = 0.05, CELL = 0.02;

export async function loadFigure({ scene, rig, url }) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  let src = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isMesh && !src) src = o; });
  // dequantised to floats (the file stores 16-bit positions), then the node's matrix applied: metres, body frame
  const g = new THREE.BufferGeometry(), sg = src.geometry;
  for (const k of ['position', 'normal', 'uv']) {
    const a = sg.attributes[k], f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
  }
  g.setIndex(sg.index); g.applyMatrix4(src.matrixWorld);
  const world = Float32Array.from(g.attributes.position.array), n = world.length / 3;
  // the binding made with the figure (scripts/build-figure.mjs, in Meshy's own stance): up to four segments and their weights.
  // seg keeps the two largest as (a, b, share of b) for the floor and table checks of body-ex-mode.js
  const sa = sg.attributes._seg, sw = sg.attributes._segw;
  const segI = Uint8Array.from({ length: n * 4 }, (_, i) => sa.getComponent(i >> 2, i & 3)), segW = Uint8Array.from({ length: n * 4 }, (_, i) => sw.getComponent(i >> 2, i & 3));
  const seg = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const wa = segW[i * 4], wb = segW[i * 4 + 1]; seg[i * 4] = segI[i * 4]; seg[i * 4 + 1] = wb ? segI[i * 4 + 1] : segI[i * 4]; seg[i * 4 + 2] = Math.round(wb / Math.max(1, wa + wb) * 255); }
  g.setAttribute('aSeg', new THREE.BufferAttribute(segI, 4, false));
  g.setAttribute('aSegW', new THREE.BufferAttribute(segW, 4, true));
  const glow = new Float32Array(n * 4); g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 4));
  const old = src.material;
  const mat = new THREE.MeshStandardMaterial({ map: old.map, normalMap: old.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.6, metalness: 0 });
  // forearm twist (turning the palm up or down) spread along the forearm, from none at the elbow to all of it at the wrist,
  // as in a real forearm: the rig turns the whole forearm, which wrung the elbow's skin into a twisted knot on this figure
  const FORE = [5, 10], V3 = () => new THREE.Vector3();
  const U = { uQr: { value: Array.from({ length: NSEG }, () => new THREE.Vector4(0, 0, 0, 1)) }, uQd: { value: Array.from({ length: NSEG }, () => new THREE.Vector4()) }, uPosed: { value: 0 }, uGlowK: { value: 0 },
    uTwJ: { value: [V3(), V3()] }, uTwAx: { value: [V3(), V3()] }, uTwAng: { value: [0, 0] }, uTwLen: { value: [0.25, 0.25] } };
  // the hinge folds: thigh-shank (bend toward the back) and upper arm-forearm (toward the front), each side
  const FOLD = [[14, -1], [17, -1], [4, 1], [9, 1]];
  Object.assign(U, { uFoldSeg: { value: FOLD.map(([s]) => s) }, uFoldJ: { value: FOLD.map(([s]) => rig.J[s + 1].clone()) }, uFoldDir: { value: FOLD.map(([, z]) => new THREE.Vector3(0, 0, z)) } });
  FORE.forEach((s, k) => { U.uTwJ.value[k].copy(rig.J[s]); U.uTwAx.value[k].copy(rig.axis[s]); U.uTwLen.value[k] = rig.J[s + 1].distanceTo(rig.J[s]); });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    // dual-quaternion skinning: blending two segments keeps the skin's volume where linear blending collapsed it and pulled
    // loose sheets out of the armpit and shoulder with the arm raised (Suri, Dec 19: "distorted")
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aSeg; attribute vec4 aSegW; uniform vec4 uQr[${NSEG}]; uniform vec4 uQd[${NSEG}]; uniform float uPosed;
        uniform vec3 uTwJ[2]; uniform vec3 uTwAx[2]; uniform float uTwAng[2]; uniform float uTwLen[2];
        vec4 qmul(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
        // a segment's dual quaternion; on the forearm, with the share of the palm turn at this place along it
        void segDQ(int s, vec3 p, out vec4 r, out vec4 d) {
          r = uQr[s]; d = uQd[s];
          int k = s == ${FORE[0]} ? 0 : s == ${FORE[1]} ? 1 : -1; if (k < 0) return;
          vec3 ax = uTwAx[k], J = uTwJ[k]; float t = clamp(dot(p - J, ax) / uTwLen[k], 0.0, 1.0), a = uTwAng[k] * smoothstep(0.0, 1.0, t);
          vec4 tr = vec4(ax * sin(a * 0.5), cos(a * 0.5));
          vec3 rj = J + 2.0 * cross(tr.xyz, cross(tr.xyz, J) + tr.w * J);
          vec4 td = 0.5 * qmul(vec4(J - rj, 0.0), tr);
          vec4 nd = qmul(r, td) + qmul(d, tr); r = qmul(r, tr); d = nd;
        }
        vec3 qrot(vec4 r, vec3 v) { return v + 2.0 * cross(r.xyz, cross(r.xyz, v) + r.w * v); }
        vec3 dqPoint(vec4 r, vec4 d, vec3 p) { return qrot(r, p) + 2.0 * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz)); }
        uniform int uFoldSeg[4]; uniform vec3 uFoldJ[4]; uniform vec3 uFoldDir[4];
        float segW(vec4 s, vec4 w, int g) { float f = float(g); return (abs(s.x - f) < 0.5 ? w.x : 0.0) + (abs(s.y - f) < 0.5 ? w.y : 0.0) + (abs(s.z - f) < 0.5 ? w.z : 0.0) + (abs(s.w - f) < 0.5 ? w.w : 0.0); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec4 skR = vec4(0.0, 0.0, 0.0, 1.0), skD = vec4(0.0); vec3 skLin = position; float skFold = 0.0;
        if (uPosed > 0.5) {
          // up to four segments, each kept on the same side as the first (shortest path)
          vec4 r0, d0, r, d; segDQ(int(aSeg.x + 0.5), position, r0, d0); skR = r0 * aSegW.x; skD = d0 * aSegW.x; skLin = dqPoint(r0, d0, position) * aSegW.x;
          segDQ(int(aSeg.y + 0.5), position, r, d); float w = dot(r0, r) < 0.0 ? -aSegW.y : aSegW.y; skR += r * w; skD += d * w; skLin += dqPoint(r, d, position) * aSegW.y;
          segDQ(int(aSeg.z + 0.5), position, r, d); w = dot(r0, r) < 0.0 ? -aSegW.z : aSegW.z; skR += r * w; skD += d * w; skLin += dqPoint(r, d, position) * aSegW.z;
          segDQ(int(aSeg.w + 0.5), position, r, d); w = dot(r0, r) < 0.0 ? -aSegW.w : aSegW.w; skR += r * w; skD += d * w; skLin += dqPoint(r, d, position) * aSegW.w;
          float l = length(skR); skR /= l; skD /= l;
          objectNormal = qrot(skR, objectNormal);
          // knees and elbows: on the inner side of the bend the skin blends linearly, so it folds in instead of bulging out
          // in flaps (dual quaternions keep the volume, which pushed the back of a deeply bent knee out sideways)
          for (int k = 0; k < 4; k++) {
            float wp = segW(aSeg, aSegW, uFoldSeg[k]), wc = segW(aSeg, aSegW, uFoldSeg[k] + 1);
            skFold = max(skFold, clamp(min(wp, wc) * 2.5, 0.0, 1.0) * smoothstep(-0.01, 0.03, dot(position - uFoldJ[k], uFoldDir[k])));
          }
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (uPosed > 0.5) transformed = mix(dqPoint(skR, skD, position), skLin, skFold);`);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aGlow; varying vec4 vGlow; varying float vRestY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vRestY = position.y;');
    // the soles came out white (Meshy never saw them): the pale texels at the bottom of the feet take the skin's colour
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGlow; varying float vRestY; uniform float uGlowK;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float soleK = (1.0 - smoothstep(0.055, 0.075, vRestY)) * smoothstep(0.22, 0.42, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.3, 0.2), soleK);
        // not on the shorts or the hair (dark texels): the glow is on skin only
        float glowK = vGlow.a * uGlowK * smoothstep(0.06, 0.14, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vGlow.rgb, glowK * 0.72);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow.rgb * glowK * 0.22;');
  };
  mat.customProgramCacheKey = () => 'body-figure';
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; mesh.name = 'athlete-figure';
  scene.add(mesh);

  // ---------- the glow: which skin points lie over the worked muscles ----------
  // under: for each skin point, the outer muscle nearest to it (so a thin anatomy limb under a thick figure limb still
  // lights the right side); muscles that are nearest to no skin point (deep ones) and nerves glow by distance instead
  let under = null;
  function mapMuscles(pts, part) {
    const cells = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
    for (let i = 0; i < pts.length / 3; i++) { const c = key(Math.floor(pts[i * 3] / CELL), Math.floor(pts[i * 3 + 1] / CELL), Math.floor(pts[i * 3 + 2] / CELL)); let a = cells.get(c); if (!a) cells.set(c, a = []); a.push(i); }
    under = new Int16Array(n).fill(-1);
    for (let v = 0; v < n; v++) {
      const x = world[v * 3], y = world[v * 3 + 1], z = world[v * 3 + 2], gx = Math.floor(x / CELL), gy = Math.floor(y / CELL), gz = Math.floor(z / CELL);
      let best = Infinity, bi = -1;
      for (let r = 0; r <= 4; r++) {
        for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let l = -r; l <= r; l++) {
          if (Math.max(Math.abs(i), Math.abs(j), Math.abs(l)) !== r) continue;
          const a = cells.get(key(gx + i, gy + j, gz + l)); if (!a) continue;
          for (const q of a) { const d = (pts[q * 3] - x) ** 2 + (pts[q * 3 + 1] - y) ** 2 + (pts[q * 3 + 2] - z) ** 2; if (d < best) { best = d; bi = part[q]; } }
        }
        if (bi >= 0 && best < (r * CELL) ** 2) break;
      }
      under[v] = bi;
    }
  }
  // neighbours, for softening the glow's edge
  let nbr = null;
  function neighbours() {
    if (nbr) return nbr;
    const I = g.index.array, deg = new Uint32Array(n + 1);
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { deg[I[t + k] + 1] += 2; }
    for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
    const list = new Uint32Array(deg[n]), fill = deg.slice(0, n);
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k]; list[fill[a]++] = I[t + (k + 1) % 3]; list[fill[a]++] = I[t + (k + 2) % 3]; }
    return (nbr = { deg, list });
  }
  const cache = new Map();
  // groups: [{ color: THREE.Color, parts: Set of muscle part indices, pts: Float32Array (rest, metres) for distance glow }]
  function setGlow(key, groups) {
    if (!groups?.length) { glow.fill(0); g.attributes.aGlow.needsUpdate = true; return; }
    let out = cache.get(key);
    if (!out) {
      out = new Float32Array(n * 4);
      const put = (v, c, w) => { if (w > out[v * 4 + 3]) { out[v * 4] = c.r; out[v * 4 + 1] = c.g; out[v * 4 + 2] = c.b; out[v * 4 + 3] = w; } };
      for (const { color, parts, pts } of groups) {
        const W = new Float32Array(n); let hits = 0;
        if (under && parts?.size) for (let v = 0; v < n; v++) if (parts.has(under[v])) { W[v] = 1; hits++; }
        if (hits < 40 && pts?.length) { // deep muscle or nerve: by distance
          const cells = new Map(), k = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
          for (let i = 0; i < pts.length; i += 3) { const c = k(Math.floor(pts[i] / CELL), Math.floor(pts[i + 1] / CELL), Math.floor(pts[i + 2] / CELL)); let a = cells.get(c); if (!a) cells.set(c, a = []); a.push(i); }
          for (let v = 0; v < n; v++) {
            const x = world[v * 3], y = world[v * 3 + 1], z = world[v * 3 + 2], gx = Math.floor(x / CELL), gy = Math.floor(y / CELL), gz = Math.floor(z / CELL);
            let best = FAR * FAR;
            for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let l = -2; l <= 2; l++) {
              const a = cells.get(k(gx + i, gy + j, gz + l)); if (!a) continue;
              for (const q of a) { const d = (pts[q] - x) ** 2 + (pts[q + 1] - y) ** 2 + (pts[q + 2] - z) ** 2; if (d < best) best = d; }
            }
            W[v] = Math.max(W[v], 1 - smooth(Math.sqrt(best), NEAR, FAR));
          }
        }
        // soften the edge: a few passes of neighbour averaging
        const { deg, list } = neighbours(); let A = W, B = new Float32Array(n);
        for (let it = 0; it < 4; it++) { for (let v = 0; v < n; v++) { let s = A[v] * 2, c = 2; for (let e = deg[v]; e < deg[v + 1]; e++) { s += A[list[e]]; c++; } B[v] = s / c; } [A, B] = [B, A]; }
        for (let v = 0; v < n; v++) if (A[v] > 0.01) put(v, color, smooth(A[v], 0.05, 0.6));
      }
      cache.set(key, out);
    }
    glow.set(out); g.attributes.aGlow.needsUpdate = true;
  }
  // M: the rig's matrices; fore: the forearm turn of each side (rig values fpR, fpL, degrees): the forearm matrices are
  // used without it, and the shader adds it back along the forearm. Kept on the CPU too (skinPoint), so the floor and
  // table checks see exactly the skin that is drawn
  const DQ = Array.from({ length: NSEG }, () => new Float64Array(8)), TW = [0, 0];
  function setBones(M, fore) {
    const B = M.map((m) => m.clone());
    FORE.forEach((s, k) => {
      const deg = (fore?.[k] || 0) * (k === 0 ? 1 : -1), ax = rig.axis[s].clone().negate(), J = rig.J[s]; // the rig's qa(foreUp, sg * fp)
      const tw = new THREE.Matrix4().makeTranslation(J.x, J.y, J.z).multiply(new THREE.Matrix4().makeRotationAxis(ax, THREE.MathUtils.degToRad(deg))).multiply(new THREE.Matrix4().makeTranslation(-J.x, -J.y, -J.z));
      B[s].multiply(tw.invert()); // M5 = M5n * twist  ->  M5n
      TW[k] = U.uTwAng.value[k] = THREE.MathUtils.degToRad(deg) * -1; // rotation about +axis (elbow to wrist) = minus rotation about foreUp
    });
    // rigid matrices -> dual quaternions (real part q, dual part 0.5 * t * q)
    for (let s = 0; s < NSEG; s++) {
      const q = _q.setFromRotationMatrix(B[s]), e = B[s].elements, t = [e[12], e[13], e[14]], D = DQ[s];
      D[0] = q.x; D[1] = q.y; D[2] = q.z; D[3] = q.w;
      D[4] = 0.5 * (t[0] * q.w + t[1] * q.z - t[2] * q.y); D[5] = 0.5 * (-t[0] * q.z + t[1] * q.w + t[2] * q.x); D[6] = 0.5 * (t[0] * q.y - t[1] * q.x + t[2] * q.w); D[7] = -0.5 * (t[0] * q.x + t[1] * q.y + t[2] * q.z);
      U.uQr.value[s].set(D[0], D[1], D[2], D[3]); U.uQd.value[s].set(D[4], D[5], D[6], D[7]);
    }
  }
  // the shader's skinning on the CPU: where skin point i is drawn now (and, with nOut, its normal)
  const qm = (a, b, o) => { const x = a[3] * b[0] + b[3] * a[0] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] + b[3] * a[1] + a[2] * b[0] - a[0] * b[2], z = a[3] * b[2] + b[3] * a[2] + a[0] * b[1] - a[1] * b[0], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]; o[0] = x; o[1] = y; o[2] = z; o[3] = w; return o; };
  const sr = [0, 0, 0, 0], sd = [0, 0, 0, 0], tr = [0, 0, 0, 0], td = [0, 0, 0, 0], t1 = [0, 0, 0, 0], t2 = [0, 0, 0, 0], r0 = [0, 0, 0, 0], accR = [0, 0, 0, 0], accD = [0, 0, 0, 0];
  function segDQ(s, x, y, z) {
    const D = DQ[s]; for (let c = 0; c < 4; c++) { sr[c] = D[c]; sd[c] = D[c + 4]; }
    const k = s === FORE[0] ? 0 : s === FORE[1] ? 1 : -1; if (k < 0) return;
    const ax = U.uTwAx.value[k], J = U.uTwJ.value[k];
    let t = ((x - J.x) * ax.x + (y - J.y) * ax.y + (z - J.z) * ax.z) / U.uTwLen.value[k]; t = Math.min(1, Math.max(0, t));
    const a = TW[k] * t * t * (3 - 2 * t), sn = Math.sin(a / 2); tr[0] = ax.x * sn; tr[1] = ax.y * sn; tr[2] = ax.z * sn; tr[3] = Math.cos(a / 2);
    // the point J stays: translation J - rot(J)
    const Jv = [J.x, J.y, J.z], c1 = [tr[1] * Jv[2] - tr[2] * Jv[1] + tr[3] * Jv[0], tr[2] * Jv[0] - tr[0] * Jv[2] + tr[3] * Jv[1], tr[0] * Jv[1] - tr[1] * Jv[0] + tr[3] * Jv[2]];
    const rj = [Jv[0] + 2 * (tr[1] * c1[2] - tr[2] * c1[1]), Jv[1] + 2 * (tr[2] * c1[0] - tr[0] * c1[2]), Jv[2] + 2 * (tr[0] * c1[1] - tr[1] * c1[0])];
    qm([Jv[0] - rj[0], Jv[1] - rj[1], Jv[2] - rj[2], 0], tr, td); for (let c = 0; c < 4; c++) td[c] *= 0.5;
    qm(sr, td, t1); qm(sd, tr, t2); for (let c = 0; c < 4; c++) sd[c] = t1[c] + t2[c];
    qm(sr, tr, t1); for (let c = 0; c < 4; c++) sr[c] = t1[c];
  }
  const lin = new THREE.Vector3(), dqP = (r, d, x, y, z, o) => { // a point moved by one dual quaternion
    const [rx, ry, rz, rw] = r, [dx, dy, dz, dw] = d, cx = ry * z - rz * y + rw * x, cy = rz * x - rx * z + rw * y, cz = rx * y - ry * x + rw * z;
    return o.set(x + 2 * (ry * cz - rz * cy) + 2 * (rw * dx - dw * rx + ry * dz - rz * dy), y + 2 * (rz * cx - rx * cz) + 2 * (rw * dy - dw * ry + rz * dx - rx * dz), z + 2 * (rx * cy - ry * cx) + 2 * (rw * dz - dw * rz + rx * dy - ry * dx));
  };
  const _p = new THREE.Vector3(), smooth01 = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const nrm = g.attributes.normal.array;
  function skinPoint(i, out, nOut) {
    const x = world[i * 3], y = world[i * 3 + 1], z = world[i * 3 + 2];
    accR.fill(0); accD.fill(0); lin.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w0 = segW[i * 4 + k] / 255; let w = w0; if (!w && k) continue;
      segDQ(segI[i * 4 + k], x, y, z);
      if (k === 0) for (let c = 0; c < 4; c++) r0[c] = sr[c]; else if (r0[0] * sr[0] + r0[1] * sr[1] + r0[2] * sr[2] + r0[3] * sr[3] < 0) w = -w;
      for (let c = 0; c < 4; c++) { accR[c] += sr[c] * w; accD[c] += sd[c] * w; }
      lin.addScaledVector(dqP(sr, sd, x, y, z, _p), w0);
    }
    const l = Math.hypot(accR[0], accR[1], accR[2], accR[3]); for (let c = 0; c < 4; c++) { accR[c] /= l; accD[c] /= l; }
    dqP(accR, accD, x, y, z, out);
    if (nOut) { const nx = nrm[i * 3], ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2], [rx, ry, rz, rw] = accR, cx = ry * nz - rz * ny + rw * nx, cy = rz * nx - rx * nz + rw * ny, cz = rx * ny - ry * nx + rw * nz;
      nOut.set(nx + 2 * (ry * cz - rz * cy), ny + 2 * (rz * cx - rx * cz), nz + 2 * (rx * cy - ry * cx)); }
    let fold = 0; // as in the shader: knees and elbows blend linearly on the inner side of the bend
    for (let k = 0; k < 4; k++) {
      let wp = 0, wc = 0; const sP = U.uFoldSeg.value[k];
      for (let j = 0; j < 4; j++) { const g = segI[i * 4 + j], w = segW[i * 4 + j] / 255; if (g === sP) wp += w; else if (g === sP + 1) wc += w; }
      const J = U.uFoldJ.value[k], D = U.uFoldDir.value[k];
      fold = Math.max(fold, Math.min(1, Math.min(wp, wc) * 2.5) * smooth01((x - J.x) * D.x + (y - J.y) * D.y + (z - J.z) * D.z, -0.01, 0.03));
    }
    return fold ? out.lerp(lin, fold) : out;
  }
  return {
    mesh, world, seg, segI, segW,
    setPosed: (on) => { U.uPosed.value = on ? 1 : 0; },
    setBones, skinPoint,
    setGlow, mapMuscles, hasMap: () => !!under, setGlowLevel: (k) => { U.uGlowK.value = k; },
  };
}
