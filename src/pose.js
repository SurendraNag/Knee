// Moving the joints of a page's model (hand: wrist, fingers, thumb; head: head and neck, jaw).
// A rig is a tree of segments (forearm, hand, each finger bone ...). Each segment turns about a pivot relative to its parent.
// Bones are rigid: the whole mesh follows one segment through its object transform, so picking, injuries and tags on bones
// keep working unchanged. Soft tissue (skin, muscles, tendons, vessels, nerves, cartilage, ligaments) bends: every vertex is
// bound to an interpolation between two segments ("pair") at a fraction, worked out once from where it sits, and moved on
// the CPU. Interpolating a pair turns about the joint by part of the angle (no candy-wrapper collapse). Near borders a
// vertex mixes two such bindings linearly.
import * as THREE from 'three';

const Q = 32; // fraction levels per pair
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _I = new THREE.Quaternion();
export const smooth = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createPose(meshes, rigDef) {
  const rig = rigDef.build(meshes); // { segs, rigid: {id: seg | [from, to, f]}, soft(id, x, y, z, info) -> [segA, segB, f, segA2, segB2, f2, w] , values, apply(values) }
  const { segs } = rig;
  const segIndex = Object.fromEntries(segs.map((s, i) => [s.name, i]));
  const S = (n) => (typeof n === 'number' ? n : segIndex[n]);
  const M = segs.map(() => new THREE.Matrix4());
  const pairs = [], pairKey = new Map();
  function pairOf(from, to, pivot) {
    from = S(from); to = S(to);
    const k = `${from}|${to}`; let i = pairKey.get(k);
    if (i === undefined) {
      i = pairs.length; pairKey.set(k, i);
      // pivot: the joint between them (the child's pivot if one is the other's descendant), else halfway between pivots
      const p = pivot || (from === to ? segs[from].pivot : isAnc(from, to) ? segs[to].pivot : isAnc(to, from) ? segs[from].pivot : segs[from].pivot.clone().add(segs[to].pivot).multiplyScalar(0.5));
      pairs.push({ from, to, p: p.clone() });
    }
    return i;
  }
  function isAnc(a, b) { for (let s = segs[b].parent; s >= 0; s = segs[s].parent) if (s === a) return true; return false; }
  const level = (f) => Math.max(0, Math.min(Q, Math.round(f * Q)));

  // ---- bind every mesh ----
  const rigidMeshes = [], softMeshes = [];
  for (const [id, mesh] of Object.entries(meshes)) {
    const info = mesh.userData.info;
    let r = rig.rigid(id, info);
    if (r !== undefined && r !== null) {
      if (!Array.isArray(r)) r = [r, r, 1];
      rigidMeshes.push({ mesh, pair: pairOf(r[0], r[1]), lv: level(r[2]) });
      continue;
    }
    const g = mesh.geometry, P = g.attributes.position.array, n = P.length / 3;
    const A = new Uint16Array(n), B = new Uint16Array(n), W = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const b = rig.soft(id, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], info);
      A[i] = pairOf(b[0], b[1]) * (Q + 1) + level(b[2]);
      if (b.length > 3 && b[6] > 0.004) { B[i] = pairOf(b[3], b[4]) * (Q + 1) + level(b[5]); W[i] = Math.round(b[6] * 255); }
      else { B[i] = A[i]; W[i] = 0; }
    }
    const rest = Float32Array.from(P), restN = Float32Array.from(g.attributes.normal.array);
    g.setAttribute('restPos', new THREE.BufferAttribute(rest, 3));
    mesh.frustumCulled = false;
    softMeshes.push({ mesh, rest, restN, A, B, W });
  }
  const T = new Float32Array(pairs.length * (Q + 1) * 12); // 3x4 matrices (column-major linear part + translation)

  // the injury shader works on rest positions: in soft meshes it reads restPos and adds the bend afterwards
  function patchShaders() {
    for (const { mesh } of softMeshes) {
      const mat = mesh.material, prev = mat.onBeforeCompile;
      mat.onBeforeCompile = (sh, r) => {
        if (prev) prev(sh, r);
        if (!sh.vertexShader.includes('vec3 injPos = position;')) return;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 restPos;')
          .replace('vec3 injPos = position;', '\n#define position restPos\nvec3 injPos = position;')
          .replace('transformed = injPos; vIP = position;', 'transformed = injPos; vIP = position;\n#undef position\ntransformed += position - restPos;');
      };
      const prevKey = mat.customProgramCacheKey;
      mat.customProgramCacheKey = () => `${prevKey ? prevKey.call(mat) : ''}-pose`;
      mat.needsUpdate = true;
    }
  }

  let values = { ...rig.defaults }, posed = false, dirtyBVH = false;
  const spreadOff = new Map(); // mesh -> spread offset (main.js "Spread apart")

  function compute() {
    rig.locals(values); // fills segs[i].local (Matrix4, relative to the parent)
    for (let i = 0; i < segs.length; i++) { const s = segs[i]; if (s.parent < 0) M[i].copy(s.local); else M[i].multiplyMatrices(M[s.parent], s.local); }
    const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), d = new THREE.Vector3(), pr = new THREE.Vector3(), tq = new THREE.Quaternion(), tm = new THREE.Matrix4();
    pairs.forEach((pr0, k) => {
      inv.copy(M[pr0.from]).invert(); rel.multiplyMatrices(inv, M[pr0.to]);
      tq.setFromRotationMatrix(rel);
      d.copy(pr0.p).applyMatrix4(rel).sub(pr0.p);
      for (let L = 0; L <= Q; L++) {
        const f = L / Q;
        _q.slerpQuaternions(_I, tq, f);
        // x -> R_f (x - p) + p + f d, then the parent's transform
        tm.makeRotationFromQuaternion(_q);
        pr.copy(pr0.p).applyQuaternion(_q);
        tm.elements[12] = pr0.p.x - pr.x + f * d.x; tm.elements[13] = pr0.p.y - pr.y + f * d.y; tm.elements[14] = pr0.p.z - pr.z + f * d.z;
        _m.multiplyMatrices(M[pr0.from], tm);
        const e = _m.elements, o = (k * (Q + 1) + L) * 12;
        T[o] = e[0]; T[o + 1] = e[1]; T[o + 2] = e[2]; T[o + 3] = e[4]; T[o + 4] = e[5]; T[o + 5] = e[6];
        T[o + 6] = e[8]; T[o + 7] = e[9]; T[o + 8] = e[10]; T[o + 9] = e[12]; T[o + 10] = e[13]; T[o + 11] = e[14];
      }
    });
  }
  function placeRigid(o) {
    const t = (o.pair * (Q + 1) + o.lv) * 12;
    _m2.set(T[t], T[t + 3], T[t + 6], T[t + 9], T[t + 1], T[t + 4], T[t + 7], T[t + 10], T[t + 2], T[t + 5], T[t + 8], T[t + 11], 0, 0, 0, 1);
    _m2.decompose(o.mesh.position, o.mesh.quaternion, _v);
    const s = spreadOff.get(o.mesh); if (s) o.mesh.position.add(s);
  }
  function skin(o) {
    const g = o.mesh.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, { rest: R, restN: RN, A, B, W } = o;
    for (let i = 0, n = A.length; i < n; i++) {
      const x = R[i * 3], y = R[i * 3 + 1], z = R[i * 3 + 2], nx = RN[i * 3], ny = RN[i * 3 + 1], nz = RN[i * 3 + 2];
      let a = A[i] * 12;
      let px = T[a] * x + T[a + 3] * y + T[a + 6] * z + T[a + 9], py = T[a + 1] * x + T[a + 4] * y + T[a + 7] * z + T[a + 10], pz = T[a + 2] * x + T[a + 5] * y + T[a + 8] * z + T[a + 11];
      let qx = T[a] * nx + T[a + 3] * ny + T[a + 6] * nz, qy = T[a + 1] * nx + T[a + 4] * ny + T[a + 7] * nz, qz = T[a + 2] * nx + T[a + 5] * ny + T[a + 8] * nz;
      const w = W[i];
      if (w) {
        const b = B[i] * 12, k = w / 255, k1 = 1 - k;
        px = px * k1 + k * (T[b] * x + T[b + 3] * y + T[b + 6] * z + T[b + 9]);
        py = py * k1 + k * (T[b + 1] * x + T[b + 4] * y + T[b + 7] * z + T[b + 10]);
        pz = pz * k1 + k * (T[b + 2] * x + T[b + 5] * y + T[b + 8] * z + T[b + 11]);
        qx = qx * k1 + k * (T[b] * nx + T[b + 3] * ny + T[b + 6] * nz); qy = qy * k1 + k * (T[b + 1] * nx + T[b + 4] * ny + T[b + 7] * nz); qz = qz * k1 + k * (T[b + 2] * nx + T[b + 5] * ny + T[b + 8] * nz);
        const l = Math.hypot(qx, qy, qz) || 1; qx /= l; qy /= l; qz /= l;
      }
      P[i * 3] = px; P[i * 3 + 1] = py; P[i * 3 + 2] = pz; N[i * 3] = qx; N[i * 3 + 1] = qy; N[i * 3 + 2] = qz;
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  }
  const isRest = (v) => Object.keys(rig.defaults).every((k) => JSON.stringify(v[k]) === JSON.stringify(rig.defaults[k]));
  let refitTimer = 0;
  function set(v) {
    values = { ...values, ...v };
    const rest = isRest(values);
    if (rest && !posed) return;
    compute();
    for (const o of rigidMeshes) { placeRigid(o); o.mesh.updateMatrixWorld(); }
    for (const o of softMeshes) {
      if (rest) { const g = o.mesh.geometry; g.attributes.position.array.set(o.rest); g.attributes.normal.array.set(o.restN); g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; }
      else skin(o);
    }
    posed = !rest; dirtyBVH = true;
    clearTimeout(refitTimer); refitTimer = setTimeout(refit, 180);
    api.onChange?.();
  }
  function refit() {
    if (!dirtyBVH) return; dirtyBVH = false;
    for (const o of softMeshes) { const g = o.mesh.geometry; g.boundsTree?.refit(); g.computeBoundingSphere(); g.boundingBox = null; }
  }
  // closest soft vertex (rest) -> its posed position, for labels and injury tags on soft tissue
  const nearCache = new Map();
  function nearestVertex(o, p) {
    const key = `${o.mesh.userData.id}|${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`;
    let best = nearCache.get(key);
    if (best === undefined) {
      const R = o.rest; let bd = Infinity; best = 0;
      for (let i = 0, n = R.length / 3; i < n; i++) { const dx = R[i * 3] - p.x, dy = R[i * 3 + 1] - p.y, dz = R[i * 3 + 2] - p.z, dd = dx * dx + dy * dy + dz * dz; if (dd < bd) { bd = dd; best = i; } }
      nearCache.set(key, best);
    }
    return best;
  }
  const softOf = new Map(softMeshes.map((o) => [o.mesh, o]));
  const api = {
    get values() { return { ...values }; },
    get posed() { return posed; },
    defaults: { ...rig.defaults },
    set,
    reset() { set({ ...rig.defaults }); },
    refit,
    patchShaders,
    isSoft: (mesh) => softOf.has(mesh),
    // spread offsets come from main.js; for rigid meshes they are added on top of the pose
    setSpread(mesh, off) { if (off) spreadOff.set(mesh, off.clone()); else spreadOff.delete(mesh); if (softOf.has(mesh) || !posed) { mesh.position.copy(off || _v.set(0, 0, 0)); return; } const o = rigidMeshes.find((r) => r.mesh === mesh); if (o) { placeRigid(o); mesh.updateMatrixWorld(); } },
    // a point given in the rest model (mesh-local) -> world, following the pose
    toWorld(mesh, p, out = new THREE.Vector3()) {
      const o = softOf.get(mesh);
      if (!o || !posed) return mesh.localToWorld(out.copy(p));
      const i = nearestVertex(o, p), P = mesh.geometry.attributes.position.array, R = o.rest;
      out.set(P[i * 3] + (p.x - R[i * 3]), P[i * 3 + 1] + (p.y - R[i * 3 + 1]), P[i * 3 + 2] + (p.z - R[i * 3 + 2]));
      return out.add(mesh.position);
    },
    // a posed mesh-local point on a soft mesh -> the same spot on the rest model (for placing injuries)
    toRest(mesh, p) {
      const o = softOf.get(mesh); if (!o || !posed) return { p: p.clone(), n: new THREE.Vector3(0, 0, 1) };
      refit();
      const g = mesh.geometry, r = g.boundsTree.closestPointToPoint(p), I = g.index.array, f = r.faceIndex * 3;
      const P = g.attributes.position.array, R = o.rest, tri = new THREE.Triangle(), bc = new THREE.Vector3();
      const v = (arr, k) => new THREE.Vector3(arr[k * 3], arr[k * 3 + 1], arr[k * 3 + 2]);
      tri.set(v(P, I[f]), v(P, I[f + 1]), v(P, I[f + 2])); tri.getBarycoord(r.point, bc);
      const mixv = (arr) => v(arr, I[f]).multiplyScalar(bc.x).add(v(arr, I[f + 1]).multiplyScalar(bc.y)).add(v(arr, I[f + 2]).multiplyScalar(bc.z));
      return { p: mixv(R), n: mixv(o.restN).normalize() };
    },
    rig, _soft: softMeshes, _pairs: pairs, Q,
  };
  return api;
}
