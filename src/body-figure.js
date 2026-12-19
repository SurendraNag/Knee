// The realistic athletic figure for the Exercises page (Suri, Dec 19 2026): a textured body made by Suri in Meshy, already
// fitted to the whole-body rig's rest stance (scripts/build-figure.mjs). It moves with the same GPU skinning as the anatomy
// packs (body-rig.js), and the worked muscles glow on its skin: each skin point takes the colour of the worked muscle
// under it (nearest muscle point within a few centimetres).
// FOR REVIEW: the glow is where the muscle lies under the skin, drawn by distance, not an exact muscle outline.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { bindPack, lengthenedRig, NSEG } from './body-rig.js';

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
  // the binding made with the figure (scripts/build-figure.mjs, in Meshy's own stance); bound here only if it is missing
  const sa = sg.attributes._seg;
  const seg = sa ? Uint8Array.from({ length: sa.count * 4 }, (_, i) => sa.getComponent(i >> 2, i & 3)) : bindPack({ info: { id: 'skin', parts: [] }, world }, lengthenedRig(rig));
  g.setAttribute('aSeg', new THREE.BufferAttribute(seg, 4, false));
  const glow = new Float32Array(n * 4); g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 4));
  const old = src.material;
  const mat = new THREE.MeshStandardMaterial({ map: old.map, normalMap: old.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.6, metalness: 0 });
  // forearm twist (turning the palm up or down) spread along the forearm, from none at the elbow to all of it at the wrist,
  // as in a real forearm: the rig turns the whole forearm, which wrung the elbow's skin into a twisted knot on this figure
  const FORE = [5, 10], V3 = () => new THREE.Vector3();
  const U = { uBones: { value: Array.from({ length: NSEG }, () => new THREE.Matrix4()) }, uPosed: { value: 0 }, uGlowK: { value: 0 },
    uTwJ: { value: [V3(), V3()] }, uTwAx: { value: [V3(), V3()] }, uTwAng: { value: [0, 0] }, uTwLen: { value: [0.25, 0.25] } };
  FORE.forEach((s, k) => { U.uTwJ.value[k].copy(rig.J[s]); U.uTwAx.value[k].copy(rig.axis[s]); U.uTwLen.value[k] = rig.J[s + 1].distanceTo(rig.J[s]); });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aSeg; uniform mat4 uBones[${NSEG}]; uniform float uPosed;
        uniform vec3 uTwJ[2]; uniform vec3 uTwAx[2]; uniform float uTwAng[2]; uniform float uTwLen[2];
        // turn p (or a direction, d = 1) about the forearm's axis by the share of the twist at its place along the forearm
        vec3 foreTwist(vec3 p, vec3 q, int s, float d) {
          int k = s == ${FORE[0]} ? 0 : s == ${FORE[1]} ? 1 : -1; if (k < 0) return q;
          vec3 ax = uTwAx[k]; float t = clamp(dot(p - uTwJ[k], ax) / uTwLen[k], 0.0, 1.0), a = uTwAng[k] * smoothstep(0.0, 1.0, t);
          vec3 o = d > 0.5 ? vec3(0.0) : uTwJ[k], v = q - o; float c = cos(a), sn = sin(a);
          return o + v * c + cross(ax, v) * sn + ax * dot(ax, v) * (1.0 - c);
        }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        int skSa = int(aSeg.x + 0.5), skSb = int(aSeg.y + 0.5); mat4 skA = uBones[skSa], skB = uBones[skSb]; float skF = aSeg.z / 255.0;
        if (uPosed > 0.5) objectNormal = normalize(mix(mat3(skA) * foreTwist(position, objectNormal, skSa, 1.0), mat3(skB) * foreTwist(position, objectNormal, skSb, 1.0), skF));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (uPosed > 0.5) transformed = mix((skA * vec4(foreTwist(position, position, skSa, 0.0), 1.0)).xyz, (skB * vec4(foreTwist(position, position, skSb, 0.0), 1.0)).xyz, skF);`);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aGlow; varying vec4 vGlow; varying float vRestY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vRestY = position.y;');
    // the soles came out white (Meshy never saw them): the pale texels at the bottom of the feet take the skin's colour
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGlow; varying float vRestY; uniform float uGlowK;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float soleK = (1.0 - smoothstep(0.055, 0.075, vRestY)) * smoothstep(0.22, 0.42, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.3, 0.2), soleK);
        diffuseColor.rgb = mix(diffuseColor.rgb, vGlow.rgb, vGlow.a * uGlowK * 0.72);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow.rgb * vGlow.a * uGlowK * 0.22;');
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
  return {
    mesh, world, seg,
    setPosed: (on) => { U.uPosed.value = on ? 1 : 0; },
    // M: the rig's matrices; fore: the forearm turn of each side (rig values fpR, fpL, degrees): the forearm matrices are
    // used without it, and the shader adds it back along the forearm
    setBones: (M, fore) => {
      for (let s = 0; s < NSEG; s++) U.uBones.value[s].copy(M[s]);
      FORE.forEach((s, k) => {
        const deg = (fore?.[k] || 0) * (k === 0 ? 1 : -1), ax = rig.axis[s].clone().negate(), J = rig.J[s]; // the rig's qa(foreUp, sg * fp)
        const tw = new THREE.Matrix4().makeTranslation(J.x, J.y, J.z).multiply(new THREE.Matrix4().makeRotationAxis(ax, THREE.MathUtils.degToRad(deg))).multiply(new THREE.Matrix4().makeTranslation(-J.x, -J.y, -J.z));
        U.uBones.value[s].multiply(tw.invert()); // M5 = M5n * twist  ->  M5n
        U.uTwAng.value[k] = THREE.MathUtils.degToRad(deg) * -1; // rotation about +axis (elbow to wrist) = minus rotation about foreUp
      });
    },
    setGlow, mapMuscles, hasMap: () => !!under, setGlowLevel: (k) => { U.uGlowK.value = k; },
  };
}
