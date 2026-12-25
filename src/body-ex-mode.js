// Exercises on the whole body (v0.62.0-preview): poses the Body Explorer (body-rig.js), puts in a chair, table, wall, step or
// mat, colours the worked muscles yellow or red, and plays the exercise with the same player as the hand and leg pages.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildBodyRig, lengthenArms, armShift, bindPack, poseMatrices, posed, sample, BODY_REST, NSEG } from './body-rig.js';
import { BODY_ANIMS, bodyFull } from './body-exercises.js';
import { FIGURE_FIT, figureIdent } from './figure-fit.js';
import { GLOW } from './exercise-anims.js';
import { mountExercisePlayer } from './exercise-player.js';
import { loadFigure } from './body-figure.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// what is shown while an exercise plays: the muscles, with the skin as a faint outline (Suri, Dec 9: "make the body look
// muscular and the muscles cleanly visible"); "See inside" shows the bones with only the worked muscles
const SHOWN = ['muscles', 'skeleton', 'joints', 'skin', 'senses'];
const SKIN_GHOST = 0.12;

export function mountBodyExercises(api) {
  const { LIMB, ARMS, sex: SEX, packs, scene, camera, flyTo, setSystem, applyFocus, partColor, modesty, privateRegion, ui, allParts, loading } = api;
  let rig = null, values = { ...BODY_REST }, cur = null, saved = null, props = null, extras = null;
  // the realistic athletic figure (Suri, Dec 19: made in Meshy) is the exercise body on the male page; ?figure=0 goes back
  // to the anatomy studio body. "See inside" still shows the anatomy.
  let fig = null; const USE_FIG = SEX === 'male' && new URLSearchParams(location.search).get('figure') !== '0';
  const bound = new Set();
  const byName = new Map(); // part name -> [{ pack, i }]
  const findParts = (n) => {
    if (!byName.size) for (const a of allParts) { if (!byName.has(a.p.name)) byName.set(a.p.name, []); byName.get(a.p.name).push({ pack: a.pack, i: a.i }); }
    return byName.get(n) || [];
  };

  // ---------- getting the body ready ----------
  // fit limb girth (Suri + anatomy review, Dec 14): thigh, calf, upper arm, forearm scale round the bone axis
  // thigh 20% less full than first tried (Suri, Dec 14: "too full"): girth area x0.8, so 1.26 -> 1.13
  const LIMB_SCALE = SEX === 'female' ? [1.07, 1.05, 1.13, 1.08] : [1.13, 1.1, 1.26, 1.15];
  function setLimbs() {
    for (const [a, l] of [[4, 14], [9, 17]]) {
      [[l, l + 1, 0, 1], [l + 1, l + 2, 1, 2], [a, a + 1, 2, 3], [a + 1, a + 2, 3, 4]].forEach(([s0, s1, k, kind]) => {
        LIMB.a.value[s0].copy(rig.J[s0]); LIMB.b.value[s0].copy(rig.J[s1]); LIMB.s.value[s0] = LIMB_SCALE[k]; LIMB.k.value[s0] = kind;
      });
    }
  }
  // the same widening on the CPU (settling on the mat), mirroring the shader in body.js
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const _ld = new THREE.Vector3(), _lc = new THREE.Vector3();
  function girth(v, sg) {
    const ls = LIMB.s.value[sg]; if (ls === 1) return v;
    const la = LIMB.a.value[sg], k = LIMB.k.value[sg]; _ld.copy(LIMB.b.value[sg]).sub(la);
    const t = _lc.copy(v).sub(la).dot(_ld) / _ld.lengthSq();
    const f = k < 1.5 ? sm(0, 0.2, t) * (1 - sm(0.62, 0.95, t)) : k < 2.5 ? sm(0.06, 0.22, t) * (1 - sm(0.45, 0.8, t)) : k < 3.5 ? sm(0.1, 0.32, t) * (1 - sm(0.68, 0.92, t)) : sm(0.02, 0.14, t) * (1 - sm(0.35, 0.75, t));
    _lc.copy(la).addScaledVector(_ld, t);
    return v.sub(_lc).multiplyScalar(1 + (ls - 1) * f).add(_lc);
  }
  function prepare(pk) {
    if (!rig || !pk?.mesh || bound.has(pk.info.id)) return;
    if (!bound.size) setLimbs();
    const seg = bindPack(pk, rig, { keep: api.keepRegion });
    pk.mesh.geometry.setAttribute('aSeg', new THREE.BufferAttribute(seg, 4, false));
    // the skin is a shell with an outer and an inner surface: mark the outer one (normal pointing away from the bone), which
    // the studio look pulls in a little (the inner one stays)
    if (pk.info.id === 'skin') {
      const W = pk.world, N = pk.mesh.geometry.attributes.normal.array, n = W.length / 3, out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let best = Infinity, cx = 0, cy = 0, cz = 0; const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2];
        for (const c of rig.caps[seg[i * 4 + (seg[i * 4 + 2] > 127 ? 1 : 0)]] || []) {
          const ax = c.b.x - c.a.x, ay = c.b.y - c.a.y, az = c.b.z - c.a.z, ll = ax * ax + ay * ay + az * az;
          let t = ll > 1e-12 ? ((x - c.a.x) * ax + (y - c.a.y) * ay + (z - c.a.z) * az) / ll : 0; t = Math.max(0, Math.min(1, t));
          const px = c.a.x + ax * t, py = c.a.y + ay * t, pz = c.a.z + az * t, d = (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2;
          if (d < best) { best = d; cx = px; cy = py; cz = pz; }
        }
        out[i] = N[i * 3] * (x - cx) + N[i * 3 + 1] * (y - cy) + N[i * 3 + 2] * (z - cz) > 0 ? 1 : 0;
      }
      pk.mesh.geometry.setAttribute('aOuter', new THREE.BufferAttribute(out, 1));
      // the faceless egg head: fitted to the head's skin (above the neck)
      if (pk.skinU?.uHeadC) {
        const lo = [9, 9, 9], hi = [-9, -9, -9];
        for (let i = 0; i < n; i++) { if ((seg[i * 4 + 2] > 127 ? seg[i * 4 + 1] : seg[i * 4]) !== 3 || W[i * 3 + 1] < rig.J[3].y + 0.07) continue; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], W[i * 3 + k]); hi[k] = Math.max(hi[k], W[i * 3 + k]); } }
        if (hi[1] > lo[1]) { pk.skinU.uHeadC.value.set((lo[0] + hi[0]) / 2, hi[1] - 0.108, (lo[2] + hi[2]) / 2 + 0.004); pk.skinU.uHeadR.value.set((hi[0] - lo[0]) / 2 * 0.93, 0.11, (hi[2] - lo[2]) / 2 * 0.86); }
      }
    }
    pk.mesh.frustumCulled = false;
    bound.add(pk.info.id);
    if (cur) setPosed(pk, true);
  }
  function setPosed(pk, on) { const U = pk.skinU; if (!U) return; U.uPosed.value = on ? 1 : 0; }
  async function ready() {
    for (const id of SHOWN) if (!packs[id].mesh) await api.loadPack(id);
    if (!rig) {
      loading?.(true, 'Getting the body ready to move…'); await new Promise((r) => setTimeout(r, 30));
      rig = buildBodyRig(packs.skeleton);
      lengthenArms(rig, 0.025); // upper arm 2.5 cm longer (anatomy review, Dec 14)
      [4, 9].forEach((a, k) => { ARMS.a.value[k].copy(rig.J0[a]); ARMS.b.value[k].copy(rig.J0[a + 1]); ARMS.d.value[k].copy(rig.armD[a]); });
      extras = makeExtras();
    }
    for (const pk of Object.values(packs)) if (pk.mesh) prepare(pk);
    if (USE_FIG && !fig) {
      loading?.(true, 'Getting the athlete ready…');
      try { fig = await loadFigure({ scene, rig, url: `${import.meta.env.BASE_URL}figure/athlete.glb` }); mapFigure(); }
      catch (e) { console.warn('athlete figure not loaded, using the anatomy body', e); fig = null; }
    }
    loading?.(false);
  }

  // the anatomy's points in the figure's frame (arms lengthened as in the shaders, limbs widened as in the studio look)
  function restPts(pk, ranges, every = 1) {
    const W = pk.world, S = pk.mesh.geometry.attributes.aSeg.array, out = [], q = V();
    for (const [v0, vc] of ranges) for (let i = v0; i < v0 + vc; i += every) {
      const sg = S[i * 4 + 2] > 127 ? S[i * 4 + 1] : S[i * 4]; q.fromArray(W, i * 3); armShift(rig, q, sg); girth(q, sg); out.push(q.x, q.y, q.z);
    }
    return out;
  }
  // which outer muscle lies under each point of the figure's skin
  function mapFigure() {
    const mus = packs.muscles, pts = [], part = [];
    mus.info.parts.forEach((p, i) => { if (DEEP.test(p.name) || p.private) return; const P = restPts(mus, p.pieces || [[p.v0, p.vc]], 3); for (let k = 0; k < P.length; k += 3) { pts.push(P[k], P[k + 1], P[k + 2]); part.push(i); } });
    fig.mapMuscles(Float32Array.from(pts), Int16Array.from(part));
  }
  // the glow groups of an exercise, for the figure: one per colour
  function figureGlow(a) {
    if (!fig) return;
    const groups = a.work.map((w) => {
      const parts = new Set(), pts = [];
      for (const n of w.names) {
        if (n[0] === '@') continue; // the drawn nerve and carpal tunnel roof show through the skin themselves
        for (const { pack, i } of findParts(n)) {
          const pk = packs[pack]; if (!pk.mesh?.geometry.attributes.aSeg) continue;
          if (pack === 'muscles') parts.add(i);
          const p = pk.info.parts[i]; pts.push(...restPts(pk, p.pieces || [[p.v0, p.vc]], 2));
        }
      }
      return { color: new THREE.Color(GLOW[w.col]), parts, pts: Float32Array.from(pts) };
    });
    fig.setGlow(a.id, groups);
  }
  // the body surface used for resting on the mat, the table and the pillow: the figure's skin, or the anatomy's packs
  function surfaces(ids) {
    if (fig) return [{ S: fig.seg, W: fig.world, raw: true }];
    return ids.filter((id) => packs[id]?.mesh?.geometry.attributes.aSeg).map((id) => ({ S: packs[id].mesh.geometry.attributes.aSeg.array, W: packs[id].world }));
  }

  // ---------- the median nerve and the roof of the carpal tunnel (not in the whole-body model): drawn here ----------
  function makeExtras() {
    const P = rig.pts, s = 'R', sh = P.sh[s], el = P.elb[s], wr = P.wr[s], mc = P.mcp[s];
    const med = V(0.018, 0, 0); // toward the body (right arm)
    const path = new THREE.CatmullRomCurve3([
      sh.clone().lerp(el, 0.45).add(V(0.02, 0, 0.014)), el.clone().add(med.clone().multiplyScalar(0.7)).add(V(0, 0.012, 0.02)),
      el.clone().lerp(wr, 0.5).add(V(0.004, 0, 0.013)), wr.clone().add(V(0.001, 0.014, 0.014)), wr.clone().add(V(0, -0.008, 0.013)), mc.clone().add(V(0.002, 0.012, 0.011)),
    ]);
        // drawn through the muscles over it, so the nerve can be followed from elbow to palm
    const seeThrough = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, depthTest: false, transparent: true, opacity: 0.92 });
    const nerve = new THREE.Mesh(new THREE.TubeGeometry(path, 90, 0.0032, 8, false), seeThrough(0xf0cf63));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.004), seeThrough(0xdfe6ea));
    roof.geometry.translate(wr.x, wr.y - 0.006, wr.z + 0.018);
    const out = [];
    for (const [key, m] of [['@median', nerve], ['@retinaculum', roof]]) {
      const g = m.geometry, rest = g.attributes.position.array.slice();
      const seg = bindPack({ info: { id: key, parts: [] }, world: rest }, rig);
      m.renderOrder = 12; m.visible = false; scene.add(m);
      out.push({ key, mesh: m, rest, seg, base: m.material.color.clone() });
    }
    return out;
  }
  const _a = V(), _b = V();
  function skinExtras() {
    for (const e of extras || []) {
      const pos = e.mesh.geometry.attributes.position, A = pos.array;
      for (let i = 0; i < A.length / 3; i++) {
        _a.fromArray(e.rest, i * 3); _b.copy(_a);
        _a.applyMatrix4(rig.M[e.seg[i * 4]]); _b.applyMatrix4(rig.M[e.seg[i * 4 + 1]]);
        _a.lerp(_b, e.seg[i * 4 + 2] / 255).toArray(A, i * 3);
      }
      pos.needsUpdate = true; e.mesh.geometry.computeVertexNormals(); e.mesh.geometry.computeBoundingSphere();
    }
  }

  // ---------- posing ----------
  // lying: the rig's capsule samples only roughly match the real body, so after posing, the body is moved down (or up)
  // until its real skin rests on the mat: the buttocks and thighs may flatten a little into it, nothing else goes through
  // it and nothing floats (Suri, Dec 12: "they are not touching the ground")
  const MAT_TOP = 0.014, SOFT = { 0: 0.015, 1: 0.012, 2: 0.012, 3: 0.004, 14: 0.01, 17: 0.01, 15: 0.006, 18: 0.006 };
  let settleIdx = null;
  function settle(on) {
    if (on?.mat == null || !packs.skin?.mesh?.geometry.attributes.aSeg) return;
    const { S, W, raw } = surfaces(['skin'])[0], pa = new THREE.Vector3(), pb = new THREE.Vector3();
    if (!settleIdx || settleIdx.S !== S) { const idx = []; for (let i = 0; i < S.length / 4; i += raw ? 3 : 5) idx.push(i); settleIdx = idx; settleIdx.S = S; }
    let lift = -Infinity;
    for (const i of settleIdx) {
      const a = S[i * 4], b = S[i * 4 + 1], f = S[i * 4 + 2] / 255;
      if (on.noArms && a >= 4 && a <= 13 && b >= 4 && b <= 13) continue;
      pa.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); if (!raw) { armShift(rig, pa, f > 0.5 ? b : a); girth(pa, f > 0.5 ? b : a); } if (raw) { fig.skinPoint(i, pa); pb.copy(pa); } else { pb.copy(pa); pa.applyMatrix4(rig.M[a]); pb.applyMatrix4(rig.M[b]); }
      const y = pa.y + (pb.y - pa.y) * f, sg = f > 0.5 ? b : a, soft = on.soft?.[sg] ?? SOFT[sg] ?? 0.003;
      lift = Math.max(lift, MAT_TOP - soft - y);
    }
    if (lift > -Infinity) { const t = new THREE.Matrix4().makeTranslation(0, lift, 0); for (const m of rig.M) m.premultiply(t); }
  }
  // checks: the lowest skin point of each segment in the current pose (metres above the floor)
  function segLows(id = 'skin') {
    const { S, W, raw } = id === 'skin' ? surfaces(['skin'])[0] : { S: packs[id].mesh.geometry.attributes.aSeg.array, W: packs[id].world }, pa = new THREE.Vector3(), pb = new THREE.Vector3(), out = {};
    for (let i = 0; i < S.length / 4; i += 2) {
      const a = S[i * 4], b = S[i * 4 + 1], f = S[i * 4 + 2] / 255, sg = f > 0.5 ? b : a;
      pa.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); if (!raw) { armShift(rig, pa, sg); girth(pa, sg); } if (raw) { fig.skinPoint(i, pa); pb.copy(pa); } else { pb.copy(pa); pa.applyMatrix4(rig.M[a]); pb.applyMatrix4(rig.M[b]); }
      const y = pa.y + (pb.y - pa.y) * f; out[sg] = Math.min(out[sg] ?? 9, y);
    }
    return out;
  }
  // the lowest point of the head's skin in the current pose (for the pillow)
  function headLow() {
    const { S, W, raw } = surfaces(['skin'])[0], pa = new THREE.Vector3(), pb = new THREE.Vector3();
    let lo = Infinity;
    for (let i = 0; i < S.length / 4; i += 3) {
      const a = S[i * 4], b = S[i * 4 + 1], f = S[i * 4 + 2] / 255; if ((f > 0.5 ? b : a) !== 3) continue;
      pa.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); if (raw) { fig.skinPoint(i, pa); pb.copy(pa); } else { pb.copy(pa); pa.applyMatrix4(rig.M[a]); pb.applyMatrix4(rig.M[b]); }
      lo = Math.min(lo, pa.y + (pb.y - pa.y) * f);
    }
    return lo;
  }
  function pose(v, on) { // the figure is skinned before and after settling, so the floor checks see the drawn skin
    const fore = [v.fpR, v.fpL]; poseMatrices(rig, v, on); fig?.setBones(rig.M, fore); settle(on); fig?.setBones(rig.M, fore);
  }
  // the athlete figure lying on the back rested on its thick hair, which tipped the head back (chin up, Suri Dec 24: "his face
  // and body is not getting aligned"): as a physio would advise, a low pillow goes under the head and the neck bends a
  // little more, so the face looks up at the ceiling
  const FIG_SUPINE_NF = 12;
  const figSupine = (a) => { const v = bodyFull(a.poses[0].p); return !!fig && (v.ox ?? 0) <= -60 && !v.ly; };
  const figPose = (v) => (cur?.figNf && v.ox <= -60 && !v.ly ? { ...v, nf: v.nf + cur.figNf } : v);
  function apply(v) {
    if (!cur) return;
    values = { ...BODY_REST, ...v };
    pose(figPose(values), cur?.on);
    for (const pk of Object.values(packs)) {
      if (!pk.skinU) continue;
      for (let s = 0; s < NSEG; s++) pk.skinU.uBones.value[s].copy(rig.M[s]);
    }
    fig?.setBones(rig.M, [values.fpR, values.fpL]);
    skinExtras();
    followPrivate();
  }
  // the blurred private region moves with the pelvis
  function followPrivate() {
    const base = privateRegion; if (!base) return;
    const m = rig.M[0], lo = V(Infinity, Infinity, Infinity), hi = V(-Infinity, -Infinity, -Infinity), q = V();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { q.set(base.c[0] + sx * base.r[0], base.c[1] + sy * base.r[1], base.c[2] + sz * base.r[2]).applyMatrix4(m); lo.min(q); hi.max(q); }
    modesty.setRegion({ c: lo.clone().add(hi).multiplyScalar(0.5).toArray(), r: hi.sub(lo).multiplyScalar(0.5).toArray() });
  }
  const poseApi = { get values() { return values; }, set: (v) => apply(v), reset: () => apply(values), posed: true };

  // ---------- props: floor, chair, table, wall, step, mat ----------
  // dark studio props (artist review, Dec 13): neutral greys that do not pull the eye from the body
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a4e55, roughness: 0.7 }), pale = new THREE.MeshStandardMaterial({ color: 0x3c4047, roughness: 0.85 });
  let fadeTex = null;
  function floorFade() { // a floor that fades into the background: no visible horizon
    if (fadeTex) return fadeTex;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#bbb'); gr.addColorStop(1, '#000');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); fadeTex = new THREE.CanvasTexture(c); return fadeTex;
  }
  const box = (g, w, h, d, x, y, z, mat = wood) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  function chair(g, x, z, face = 1, back = true) {
    const top = 0.46, w = 0.46, d = 0.44;
    box(g, w, 0.035, d, x, top - 0.0175, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.035, top - 0.035, 0.035, x + sx * (w / 2 - 0.03), (top - 0.035) / 2, z + sz * (d / 2 - 0.03));
    if (back) { const bz = z - face * (d / 2 - 0.02); box(g, w, 0.46, 0.03, x, top + 0.23, bz); }
  }
  // the lowest point of the elbows and forearms (muscle and skin surfaces) in the current pose: the table top goes there,
  // so a resting arm lies on the table instead of sinking into it (Suri, Dec 11)
  const FORE = new Set([4, 5, 9, 10]);
  let armIdx = null;
  function armLow(zMin = -Infinity) {
    armIdx ||= surfaces(['muscles', 'skin']).map(({ S, W, raw }) => {
      const idx = [];
      for (let i = 0; i < S.length / 4; i++) if (FORE.has(S[i * 4]) && FORE.has(S[i * 4 + 1]) && (S[i * 4] % 5 === 0 || S[i * 4 + 1] % 5 === 0)) idx.push(i);
      return { S, W, idx, raw };
    });
    let lo = Infinity; const pa = new THREE.Vector3(), pb = new THREE.Vector3();
    for (const { S, W, idx, raw } of armIdx) for (const i of idx) {
      pa.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); if (!raw) armShift(rig, pa, S[i * 4 + 2] > 127 ? S[i * 4 + 1] : S[i * 4]); pb.copy(pa);
      if (raw) { fig.skinPoint(i, pa); pb.copy(pa); } else { pa.applyMatrix4(rig.M[S[i * 4]]); pb.applyMatrix4(rig.M[S[i * 4 + 1]]); }
      pa.lerp(pb, S[i * 4 + 2] / 255); if (pa.z > zMin && pa.y < lo) lo = pa.y;
    }
    return lo;
  }
  // the front of the trunk (belly, chest) between heights y0 and y1 in the current pose: the table's near edge stays in
  // front of it, so the body does not pass through the table (Suri, Dec 11)
  const TRUNK = new Set([0, 1, 2]);
  let trunkIdx = null;
  function trunkFront(y0, y1) {
    trunkIdx ||= surfaces(['muscles', 'skin']).map(({ S, W, raw }) => {
      const idx = [];
      for (let i = 0; i < S.length / 4; i++) if (TRUNK.has(S[i * 4]) && TRUNK.has(S[i * 4 + 1])) idx.push(i);
      return { S, W, idx, raw };
    });
    let hi = -Infinity; const pa = new THREE.Vector3(), pb = new THREE.Vector3();
    for (const { S, W, idx, raw } of trunkIdx) for (const i of idx) {
      pa.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); pb.copy(pa);
      if (raw) { fig.skinPoint(i, pa); pb.copy(pa); } else { pa.applyMatrix4(rig.M[S[i * 4]]); pb.applyMatrix4(rig.M[S[i * 4 + 1]]); }
      pa.lerp(pb, S[i * 4 + 2] / 255);
      if (pa.y > y0 && pa.y < y1 && Math.abs(pa.x) < 0.2 && pa.z > hi) hi = pa.z;
    }
    return hi;
  }
  let shTex = null;
  function shadowTex() {
    if (shTex) return shTex;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); shTex = new THREE.CanvasTexture(c); return shTex;
  }
  function buildProps(a) {
    const g = new THREE.Group(); g.name = 'exercise-props';
    // floor
    if (floor) floor.visible = false; // the room floor would fight with this one (stripes)
    const pfloor = new THREE.Mesh(new THREE.CircleGeometry(1.8, 64), new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.95, transparent: true, opacity: 0.9, alphaMap: floorFade(), depthWrite: false }));
    pfloor.rotation.x = -Math.PI / 2; pfloor.position.y = -0.001; g.add(pfloor);
    // measure the body in the position the camera looks at (and the extremes over all positions)
    const at = a.camAt ?? a.poses.length - 1;
    const poseAt = (i) => pose(figPose({ ...BODY_REST, ...bodyFull(a.poses[i].p) }), a.on);
    const all = [];
    a.poses.forEach((p, i) => { poseAt(i); all.push({ elb: sample(rig, 'elbowR')[0], isch: sample(rig, 'ischR').concat(sample(rig, 'ischL')), back: rig.samples.filter((s) => s.seg <= 3 && s.tag === 'all').map((s) => posed(rig, s.seg, s.p)), hands: [posed(rig, 6, rig.J[7]), posed(rig, 11, rig.J[12])], wrist: posed(rig, 5, rig.J[6]), body: rig.samples.map((s) => posed(rig, s.seg, s.p)), footR: posed(rig, 16, rig.J[16]) }); });
    const A = all[at];
    for (const k of a.props || []) {
      if (k === 'chair') { const z = (A.isch[0].z + A.isch[1].z) / 2 + 0.12; chair(g, 0, z); }
      if (k === 'table') {
        // near edge in front of the belly (and not far behind the elbow); the top under the lowest forearm point over it
        const near0 = Math.min(Math.max(...A.isch.map((p) => p.z)) + 0.3, A.elb.z - 0.1);
        const front = Math.max(...a.poses.map((_, i) => { poseAt(i); return trunkFront(0.6, 0.85); }));
        const near = Math.max(near0, front + 0.015);
        const top = Math.min(...a.poses.map((_, i) => { poseAt(i); return armLow(near); })) - 0.003;
        const far = a.id === 'wrist-rom' || a.tableEdge ? A.wrist.z - 0.012 : near + 0.75, w = 1.1, d = far - near;
        box(g, w, 0.03, d, 0, top - 0.015, (near + far) / 2);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.04, top - 0.03, 0.04, sx * (w / 2 - 0.04), (top - 0.03) / 2, (near + far) / 2 + sz * (d / 2 - 0.04));
      }
      if (k === 'chairSide') { const h = A.hands[1]; chair(g, h.x + 0.02, h.z - 0.18, 1); }
      if (k === 'wall') { const z = a.on?.wall != null ? a.on.wall : Math.min(...all.flatMap((x) => x.back.map((p) => p.z))) - 0.01; box(g, 1.2, 1.8, 0.05, 0, 0.9, z - 0.025, pale); }
      if (k === 'wallFront') { const z = Math.max(...all.flatMap((x) => x.hands.map((p) => p.z))) + 0.035; box(g, 1.2, 1.8, 0.05, 0, 0.9, z + 0.025, pale); }
      if (k === 'step') { const f = A.footR; box(g, 0.42, 0.15, 0.36, f.x, 0.075, f.z + 0.05, pale); }
      if (k === 'pillow') { // under the head when lying on the side: as high as the head is above the mat
        const h = Math.min(...a.poses.map((_, i) => { poseAt(i); return headLow(); }));
        const hd = all[at].body.filter((_, j) => rig.samples[j].seg === 3);
        let c = hd.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / Math.max(1, hd.length));
        if (fig) { // under the figure's own head: the middle of its lowest part
          poseAt(at); const S = fig.seg, q = V(), pts = [];
          for (let i = 0; i < S.length / 4; i += 7) if (S[i * 4] === 3 && S[i * 4 + 2] < 60) pts.push(fig.skinPoint(i, q).clone());
          const lo = Math.min(...pts.map((p) => p.y)), low = pts.filter((p) => p.y < lo + 0.04);
          if (low.length) c = low.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / low.length);
        }
        const ph = Math.max(0.02, h - MAT_TOP + 0.006), pm = new THREE.MeshStandardMaterial({ color: 0x5d6b7a, roughness: 0.95 });
        const pl = new THREE.Mesh(new RoundedBoxGeometry(0.36, ph, 0.28, 4, Math.min(0.04, ph / 2.2)), pm); pl.position.set(c.x, MAT_TOP + ph / 2, c.z); g.add(pl);
      }
      if (k === 'mat') {
        const lo = V(Infinity, 0, Infinity), hi = V(-Infinity, 0, -Infinity);
        for (const x of all) for (const p of x.body) { lo.min(p); hi.max(p); }
        const mat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.9 });
        box(g, Math.max(0.7, hi.x - lo.x + 0.2), 0.014, hi.z - lo.z + 0.3, (lo.x + hi.x) / 2, 0.007, (lo.z + hi.z) / 2, mat);
      }
    }
    // a soft shadow under the body (on the mat when lying)
    { const lo = V(Infinity, 0, Infinity), hi = V(-Infinity, 0, -Infinity); for (const p of A.body) { lo.min(p); hi.max(p); }
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.55 }));
      sh.rotation.x = -Math.PI / 2; sh.scale.set(hi.x - lo.x + 0.5, hi.z - lo.z + 0.5, 1);
      sh.position.set((lo.x + hi.x) / 2, (a.props || []).includes('mat') ? MAT_TOP + 0.0015 : 0.0015, (lo.z + hi.z) / 2); sh.renderOrder = 1; g.add(sh); }
    poseAt(at);
    return g;
  }

  // ---------- camera ----------
  function aim(a) {
    const c = a.bcam, at = a.camAt ?? a.poses.length - 1;
    pose(figPose({ ...BODY_REST, ...bodyFull(a.poses[at].p) }), a.on);
    let t;
    // 'upper': the whole body, a little toward the hands; 'body': the whole body
    { const lo = V(Infinity, Infinity, Infinity), hi = V(-Infinity, -Infinity, -Infinity); for (const s of rig.samples) { const p = posed(rig, s.seg, s.p); lo.min(p); hi.max(p); } t = lo.add(hi).multiplyScalar(0.5); }
    if (c.at === 'upper') t.lerp(posed(rig, 6, rig.J[7]), 0.2);
    apply(values);
    // keep the body clear of the exercise panel (right side on a computer, bottom on a phone)
    const dir = V(...c.dir).normalize(), dist = c.dist * (innerWidth < innerHeight ? (api.expage ? 1.9 : 1.25) : 1);
    const right = V(0, 1, 0).cross(dir).normalize(), half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    if (innerWidth >= 760) { t.addScaledVector(right, half * camera.aspect * ((420 - (api.leftPad?.() || 0)) / innerWidth)); t.y += half * 0.08; } // a little headroom under the top bar
    else t.y -= half * (api.expage ? 0.14 : 0.42);
    flyTo(t, dir.toArray(), dist);
  }

  // ---------- the worked parts glow ----------
  const _c = new THREE.Color();
  function paint(work, glow, pulse) {
    let gmax = 0;
    for (const w of work) {
      const gw = w.by === 'kf' ? Math.min(1, Math.max(0.12, (values.kfR || 0) / 90)) : glow, g = Math.min(1, (0.3 + 0.7 * gw) * pulse);
      gmax = Math.max(gmax, Math.min(1, 0.55 + 0.45 * g));
      _c.set(GLOW[w.col]);
      for (const n of w.names) {
        if (n[0] === '@') { const e = extras?.find((x) => x.key === n); if (!e) continue; e.mesh.material.color.copy(e.base).lerp(_c, Math.min(1, 0.6 + 0.4 * gw)); e.mesh.material.emissive = _c.clone().multiplyScalar(0.8 * g); continue; }
        for (const { pack, i } of findParts(n)) {
          const pk = packs[pack]; if (!pk.state) continue;
          const base = partColor(pk.info.parts[i]), k = Math.min(1, 0.6 + 0.4 * gw);
          pk.state[i * 4] = 255 * (base.r + (_c.r - base.r) * k); pk.state[i * 4 + 1] = 255 * (base.g + (_c.g - base.g) * k); pk.state[i * 4 + 2] = 255 * (base.b + (_c.b - base.b) * k);
          if (pk.state[i * 4 + 3] !== 0) pk.state[i * 4 + 3] = 255 - Math.round(200 * g);
          pk.tex.needsUpdate = true;
        }
      }
    }
    fig?.setGlowLevel(gmax);
  }
  function unpaint(work) {
    fig?.setGlowLevel(0);
    for (const w of work) for (const n of w.names) {
      if (n[0] === '@') { const e = extras?.find((x) => x.key === n); if (e) { e.mesh.material.color.copy(e.base); e.mesh.material.emissive.set(0); } continue; }
      for (const { pack, i } of findParts(n)) { const pk = packs[pack], c = partColor(pk.info.parts[i]); pk.state[i * 4] = c.r * 255; pk.state[i * 4 + 1] = c.g * 255; pk.state[i * 4 + 2] = c.b * 255; pk.state[i * 4 + 3] = 255; pk.tex.needsUpdate = true; }
    }
    applyFocus();
  }

  // the muscles that are not worked fade to a soft grey-pink, so the glowing ones stand out (physio review, Dec 10)
  const FADE = new THREE.Color(0.62, 0.55, 0.55);
  function fadeOthers(targets) {
    const mus = packs.muscles; if (!mus?.state) return;
    mus.info.parts.forEach((p, i) => { if (targets?.has(p.name)) return; const c = partColor(p).clone().lerp(FADE, targets ? 0.55 : 0);
      mus.state[i * 4] = c.r * 255; mus.state[i * 4 + 1] = c.g * 255; mus.state[i * 4 + 2] = c.b * 255; });
    mus.tex.needsUpdate = true;
  }
  // the studio look shows the outer layer of muscles only (Suri, Dec 14: "fibres protruded or broken" while moving): the
  // deep layers sit a few millimetres under the outer ones and, once the body bends, poke through them as stray strips.
  // A deep muscle that the exercise works is still shown.
  const DEEP = /intercostal|interspinal|intertransvers|rotator|semispinalis|longissimus|iliocostalis|spinalis|serratus posterior|transversus|diaphragm|papillary|aryt|crico|vocalis|thyro|uvular|palatini|glossus|geniohyoid|mylohyoid|digastric|stylohyoid|rectus capitis|obliquus capitis|longus capitis|scalenus|splenius|levator palpebrae|\b(superior|inferior|medial|lateral) rectus\b|\b(superior|inferior) oblique$|pectoralis minor|subclavius|supraspinatus|coracobrachialis|supinator|pronator quadratus|flexor digitorum profundus|flexor pollicis longus|extensor indicis|vastus intermedius|adductor (brevis|minimus)|obturator|gemellus|piriformis|quadratus femoris|gluteus minimus|psoas|iliacus|popliteus|plantaris|flexor hallucis longus|flexor digitorum longus|sphincter|puborectalis|coccygeus|perineal|interosse|lumbrical|flexor accessorius/i;
  function hideDeep(targets) {
    const mus = packs.muscles; if (!mus?.info) return;
    mus.info.parts.forEach((p, i) => { if (DEEP.test(p.name) && !targets?.has(p.name)) mus.hidden.add(i); });
  }
  function hideTract(targets) {
    const sk = packs.skeleton; if (!sk?.info) return;
    sk.hidden ||= new Set();
    sk.info.parts.forEach((p, i) => { if (/iliotibial tract/i.test(p.name)) { if (targets && !targets.has(p.name)) sk.hidden.add(i); else sk.hidden.delete(i); } });
  }
  // senses parts that showed as white blobs on the studio body (outer ear, wrist retinacula; review Dec 13): left out
  // unless the exercise works them
  function hideSenseBits(targets) {
    const se = packs.senses; if (!se?.info) return;
    se.hidden ||= new Set();
    se.info.parts.forEach((p, i) => { if (/external ear|flexor retinaculum|choroid plexus|lacrimal|tarsal plate|cornea|anterior chamber/i.test(p.name)) { if (!targets?.has(p.name)) se.hidden.add(i); else se.hidden.delete(i); } });
  }
  // the studio look (Suri, Dec 12-13): solid light-grey body, dark shorts, only the worked muscles coloured, a dark grey room
  // with a dark mat and a soft shadow; "See inside" goes back to the anatomy view
  const STUDIO_SHOWN = ['muscles', 'skin', 'senses'];
  function studio(on) {
    if (packs.skin.skinU?.uStudio) packs.skin.skinU.uStudio.value = on ? 1 : 0;
    document.body.classList.toggle('ex-studio', !!on);
    if (floor) { floor.material.color.set(on ? 0x3a3e44 : 0x1d2835); floor.material.opacity = on ? 0.9 : 0.85; floor.material.alphaMap = on ? floorFade() : null; floor.material.needsUpdate = true; }
  }
  // ---------- what is shown ----------
  function setView(v) {
    if (!v) return;
    const targets = new Set(cur ? cur.work.flatMap((w) => w.names) : []);
    studio(!v.inside);
    ui.skinOpacity = v.inside ? SKIN_GHOST : 1;
    // a real face: the head and neck as solid skin (Suri, Dec 9: the bare skull looked scary); "See inside" too
    if (packs.skin.skinU) packs.skin.skinU.uHeadSolid.value = 1;
    // the athlete figure in the studio view; "See inside" shows the anatomy
    if (fig) { fig.mesh.visible = !v.inside; if (cur) figureGlow(cur); }
    const shownNow = v.inside ? ['muscles', 'skeleton', 'joints', 'skin', 'senses'] : fig ? [] : STUDIO_SHOWN;
    for (const id of Object.keys(packs)) { const on = shownNow.includes(id); if (packs[id].on !== on) setSystem(id, on); }
    const mus = packs.muscles;
    mus.hidden = new Set();
    if (v.inside) mus.info.parts.forEach((p, i) => { if (!targets.has(p.name)) mus.hidden.add(i); });
    else hideDeep(targets);
    fadeOthers(targets);
    // the iliotibial tract (a white sheet in the skeleton pack) looked like a broken white strip on the bent thigh
    // and buttock when sitting (Suri, Dec 11): left out unless the exercise works it
    hideTract(targets); hideSenseBits(targets);
    const needsNerve = [...targets].some((n) => n === '@median'), needsRoof = [...targets].some((n) => n === '@retinaculum');
    for (const e of extras || []) e.mesh.visible = (e.key === '@median' && needsNerve) || (e.key === '@retinaculum' && needsRoof);
    applyFocus();
  }

  const player = mountExercisePlayer({
    getPose: () => poseApi, flyTo: (t, d, dist) => flyTo(t, d, dist), meshes: {}, setView, anims: BODY_ANIMS,
    full: (p) => bodyFull(p), rest: (a) => bodyFull(a?.poses?.[0]?.p || {}), paint, unpaint, aim,
    beforeStart: () => {}, afterStop: () => leave(),
    extra: (id, a) => `<p class="exp-close"><a class="btnlink" href="./${a.from}.html?ex=${id}">Close-up on the 3D ${a.from}</a></p>`,
  });

  async function start(id, opts) {
    const a = BODY_ANIMS[id]; if (!a) return false;
    if (!saved) saved = { on: Object.fromEntries(Object.entries(packs).map(([k, pk]) => [k, pk.on])), hidden: packs.muscles.hidden, skin: ui.skinOpacity, region: privateRegion };
    api.select(null);
    await ready();
    cur = { ...a, id };
    if (figSupine(a)) { cur.figNf = FIG_SUPINE_NF; if (!cur.props.includes('pillow')) cur.props = [...cur.props, 'pillow']; }
    if (props) scene.remove(props);
    props = buildProps(cur); scene.add(props);
    for (const id2 of bound) setPosed(packs[id2], true);
    fig?.setPosed(true);
    apply(bodyFull(a.poses[0].p));
    document.body.classList.add('ex-body');
    api.onStart?.(id);
    return player.start(id, opts);
  }
  // back to the explorer: standing, as it was
  function leave() {
    if (!saved) return;
    api.onStop?.();
    fadeOthers(null); hideTract(null); if (packs.senses?.hidden) packs.senses.hidden.clear(); // muscle colours and the iliotibial tract back to normal
    if (api.expage) { // the Exercises page: back to the body standing, as shown before any exercise
      cur = null;
      for (const id of bound) setPosed(packs[id], false);
      fig?.setPosed(false); fig?.setGlow(null, null);
      if (props) { scene.remove(props); props = null; }
      for (const e of extras || []) e.mesh.visible = false;
      values = { ...BODY_REST };
      idleView(); api.home(); return;
    }
    cur = null;
    for (const id of bound) setPosed(packs[id], false);
    if (fig) { fig.setPosed(false); fig.setGlow(null, null); fig.mesh.visible = false; }
    if (props) { scene.remove(props); props = null; }
    for (const e of extras || []) e.mesh.visible = false;
    packs.muscles.hidden = saved.hidden || new Set();
    ui.skinOpacity = saved.skin;
    if (packs.skin.skinU) packs.skin.skinU.uHeadSolid.value = 0;
    studio(false);
    for (const [k, on] of Object.entries(saved.on)) if (packs[k].on !== on) setSystem(k, on);
    modesty.setRegion(saved.region);
    saved = null; values = { ...BODY_REST };
    document.body.classList.remove('ex-body');
    applyFocus();
    api.home();
  }
  // the Exercises page before an exercise is picked: the body standing on the floor, muscles with a real face
  let floor = null;
  function idleView() {
    ui.skinOpacity = 1;
    if (packs.skin.skinU) packs.skin.skinU.uHeadSolid.value = 1;
    if (fig) fig.mesh.visible = true;
    for (const id of Object.keys(packs)) { const on = !fig && STUDIO_SHOWN.includes(id); if (packs[id].on !== on) setSystem(id, on); }
    packs.muscles.hidden = new Set(); hideDeep(null);
    fadeOthers(null); hideSenseBits(null);
    if (!floor) { floor = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.MeshStandardMaterial({ color: 0x1d2835, roughness: 0.95, transparent: true, opacity: 0.85 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.001; scene.add(floor); }
    floor.visible = true;
    studio(true);
    applyFocus();
  }
  async function idle() {
    saved ||= { on: Object.fromEntries(Object.entries(packs).map(([k, pk]) => [k, pk.on])), hidden: packs.muscles.hidden, skin: ui.skinOpacity, region: null };
    await ready(); idleView();
  }
  return { idle, start, stop: () => player.stop(), isOpen: () => !!cur, prepare, anims: BODY_ANIMS, _debug: () => ({ rig, extras, values, pose, cur, segLows, fig, apply, bodyFull, fit: () => ({ ...figureIdent(rig, BODY_REST), ...FIGURE_FIT }) }) };
}
