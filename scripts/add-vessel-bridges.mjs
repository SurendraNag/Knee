// Fills the gaps that BodyParts3D leaves in the neck arteries of the whole-body model (found by check-vessels.mjs):
// the common carotid arteries stop about 6 cm below the internal carotids (the carotid fork and the external carotid
// are missing), and the vertebral arteries start about 5 cm above the subclavian arteries they come from. Without these
// the blood supply to the brain looks cut off. This adds, on each side:
//   - the upper common carotid artery up to the carotid fork (about the level of the upper edge of the thyroid
//     cartilage), the start of the internal carotid artery (with its slight widening, the carotid bulb) up to where
//     BodyParts3D's internal carotid begins, and the first few centimetres of the external carotid artery;
//   - the first part of the vertebral artery from the top of the subclavian artery up to where BodyParts3D's begins.
// The fork sits at about the upper edge of the thyroid cartilage (C3-C4); the vertebral starts on the first part of the
// subclavian, beyond the aortic arch. The tubes are drawn (smooth paths between the real ends, widths taken from the real vessels), so their names say
// "drawn in". Runs on public/body and public/body-female (same neck); safe to run again (old drawn parts are replaced).
//   node scripts/add-vessel-bridges.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as THREE from 'three';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TAG = '(drawn in)';

function readPack(dir, man, id) {
  const info = man.packs.find((p) => p.id === id);
  let raw = fs.readFileSync(path.join(dir, info.file));
  if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
  const b = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), L = info.layout;
  const q = new Uint16Array(b, L.pos, info.nv * 3), n = new Int8Array(b, L.nrm, info.nv * 3), idx = new Uint16Array(b, L.idx, info.nt * 3);
  const parts = info.parts.filter((p) => !p.name.includes(TAG)).map((p) => {
    const pos = new Float32Array(p.vc * 3), nrm = new Float32Array(p.vc * 3);
    for (let i = 0; i < p.vc * 3; i++) { const k = i % 3; pos[i] = info.min[k] + (q[p.v0 * 3 + i] / 65535) * (info.max[k] - info.min[k]); nrm[i] = n[p.v0 * 3 + i] / 127; }
    return { ...p, pos, nrm, idx: Uint32Array.from(idx.subarray(p.t0 * 3, (p.t0 + p.tc) * 3)) };
  });
  return { info, parts };
}
function writePack(dir, info, parts) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let nv = 0, nt = 0;
  for (const p of parts) { nv += p.pos.length / 3; nt += p.idx.length / 3; for (let i = 0; i < p.pos.length; i++) { const k = i % 3; min[k] = Math.min(min[k], p.pos[i]); max[k] = Math.max(max[k], p.pos[i]); } }
  const pos = new Uint16Array(nv * 3), nrm = new Int8Array(nv * 3 + ((4 - ((nv * 3) % 4)) % 4)), pid = new Uint16Array(nv + (nv % 2)), idx = new Uint16Array(nt * 3);
  let v0 = 0, t0 = 0; const list = [];
  parts.forEach((p, k) => {
    const vc = p.pos.length / 3, tc = p.idx.length / 3;
    for (let i = 0; i < vc * 3; i++) { const a = i % 3; pos[v0 * 3 + i] = Math.round(((p.pos[i] - min[a]) / (max[a] - min[a])) * 65535); nrm[v0 * 3 + i] = Math.round(Math.max(-1, Math.min(1, p.nrm[i])) * 127); }
    for (let i = 0; i < vc; i++) pid[v0 + i] = k;
    for (let i = 0; i < tc * 3; i++) idx[t0 * 3 + i] = p.idx[i];
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.pos.length; i++) { const a = i % 3; lo[a] = Math.min(lo[a], p.pos[i]); hi[a] = Math.max(hi[a], p.pos[i]); }
    const c = p.c && !p.name.includes(TAG) ? p.c : [0, 1, 2].map((a) => +((lo[a] + hi[a]) / 2).toFixed(4));
    const r = p.r && !p.name.includes(TAG) ? p.r : +(Math.hypot(...[0, 1, 2].map((a) => hi[a] - lo[a])) / 2).toFixed(4);
    list.push({ id: p.id, name: p.name, system: p.system, v0, vc, t0, tc, c, r });
    v0 += vc; t0 += tc;
  });
  const raw = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(nrm.buffer), Buffer.from(pid.buffer), Buffer.from(idx.buffer)]);
  const gz = zlib.gzipSync(raw, { level: 9 });
  fs.writeFileSync(path.join(dir, info.file), gz);
  Object.assign(info, { bytes: gz.length, nv, nt, min, max, layout: { pos: 0, nrm: pos.byteLength, pid: pos.byteLength + nrm.byteLength, idx: pos.byteLength + nrm.byteLength + pid.byteLength }, parts: list });
}
// the open end of a vessel: the ring of vertices at its lowest (or highest) point, its centre and radius
function cap(p, end) {
  const V = []; for (let i = 0; i < p.pos.length; i += 3) V.push(new THREE.Vector3(p.pos[i], p.pos[i + 1], p.pos[i + 2]));
  const y = end === 'bottom' ? Math.min(...V.map((v) => v.y)) : Math.max(...V.map((v) => v.y));
  const ring = V.filter((v) => Math.abs(v.y - y) < 0.004);
  const c = ring.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / ring.length);
  // radius from the vessel's cross-section a little way in from the end
  const band = V.filter((v) => Math.abs(v.y - (end === 'bottom' ? y + 0.008 : y - 0.008)) < 0.004);
  const bc = band.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, band.length));
  const r = band.length ? band.reduce((a, v) => a + Math.hypot(v.x - bc.x, v.z - bc.z), 0) / band.length : 0.003;
  // direction of the vessel at its end (from the band centre out to the end)
  const dir = c.clone().sub(bc).normalize();
  return { c, r, dir: dir.lengthSq() ? dir : new THREE.Vector3(0, end === 'bottom' ? -1 : 1, 0) };
}
// a tube along a smooth path with a radius that changes along it; ends overlap the real vessels a little
function tube(points, radius, id, name) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const seg = 48, rad = 14, pos = [], nrm = [], idx = [];
  const frames = curve.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, P = curve.getPointAt(t), N = frames.normals[i], B = frames.binormals[i], r = radius(t);
    for (let j = 0; j < rad; j++) {
      const a = (j / rad) * Math.PI * 2, n = N.clone().multiplyScalar(Math.cos(a)).add(B.clone().multiplyScalar(Math.sin(a)));
      pos.push(P.x + n.x * r, P.y + n.y * r, P.z + n.z * r); nrm.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
    const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad;
    idx.push(a, b, c, b, d, c);
  }
  return { id, name: `${name} ${TAG}`, system: 'arterial', pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), idx: Uint32Array.from(idx) };
}
const lerp = (a, b, t) => a + (b - a) * t;
function bridges(parts) {
  const get = (n) => { const p = parts.find((x) => x.name === n); if (!p) throw new Error('missing ' + n); return p; };
  const out = [];
  for (const [side, S, sx] of [['right', 'Right', -1], ['left', 'Left', 1]]) {
    // carotid: common carotid top -> fork -> internal carotid bottom; external carotid from the fork
    const cc = cap(get(`${S} common carotid artery`), 'top'), ic = cap(get(`${S} internal carotid artery`), 'bottom');
    const fork = new THREE.Vector3(lerp(cc.c.x, ic.c.x, 0.55), lerp(cc.c.y, ic.c.y, 0.85), lerp(cc.c.z, ic.c.z, 0.5) + 0.002); // about the upper edge of the thyroid cartilage (C3-C4)
    const ccIn = cc.c.clone().addScaledVector(cc.dir, -0.004), icIn = ic.c.clone().addScaledVector(ic.dir, -0.004);
    const ccMid = cc.c.clone().lerp(fork, 0.5);
    out.push(tube([ccIn, cc.c, ccMid, fork], (t) => lerp(cc.r, cc.r * 1.05, t), `GEN-CCA-${side}`, `${S} common carotid artery, upper part`));
    // internal carotid: starts just behind and outside the external, widens into the carotid bulb
    const icStart = fork.clone().add(new THREE.Vector3(sx * 0.0015, 0.003, -0.002));
    const icMid = icStart.clone().lerp(ic.c, 0.5).add(new THREE.Vector3(sx * 0.002, 0, -0.003));
    out.push(tube([fork.clone().add(new THREE.Vector3(0, -0.003, 0)), icStart, icMid, ic.c, icIn], (t) => { const b = Math.exp(-Math.pow((t - 0.28) / 0.16, 2)); return lerp(cc.r * 1.02, ic.r, t) * (1 + 0.35 * b); }, `GEN-ICA-${side}`, `${S} internal carotid artery, first part with the carotid bulb`));
    // external carotid: forward and inward, then up, tapering (its branches are not modelled)
    const e1 = fork.clone().add(new THREE.Vector3(-sx * 0.002, 0.008, 0.006)), e2 = e1.clone().add(new THREE.Vector3(-sx * 0.001, 0.014, 0.004)), e3 = e2.clone().add(new THREE.Vector3(sx * 0.001, 0.016, -0.002));
    out.push(tube([fork.clone().add(new THREE.Vector3(0, -0.003, 0)), fork.clone().add(new THREE.Vector3(-sx * 0.001, 0.002, 0.003)), e1, e2, e3], (t) => lerp(cc.r * 0.8, cc.r * 0.45, t) * (t > 0.96 ? 0.6 : 1), `GEN-ECA-${side}`, `${S} external carotid artery, first part`));
    // vertebral: from the top of the subclavian artery, up to the real vertebral artery
    const sub = get(`${S} subclavian artery`), va = cap(get(`${S} vertebral artery`), 'bottom');
    // the vertebral comes off the first part of the subclavian, not the aortic arch: skip the subclavian's first 1.5 cm
    const arch = get('Arch of aorta'), av = []; for (let i = 0; i < arch.pos.length; i += 3) av.push(new THREE.Vector3(arch.pos[i], arch.pos[i + 1], arch.pos[i + 2]));
    const fromArch = (v) => Math.min(...av.map((a) => a.distanceTo(v)));
    const sv = []; for (let i = 0; i < sub.pos.length; i += 3) { const v = new THREE.Vector3(sub.pos[i], sub.pos[i + 1], sub.pos[i + 2]); if (side === 'right' || fromArch(v) > 0.015) sv.push(v); }
    // the subclavian surface point nearest below the vertebral, then its centre: average the cross-section there
    const near = sv.reduce((b, v) => (Math.hypot(v.x - va.c.x, v.z - va.c.z) + Math.max(0, v.y - va.c.y) * 3 < Math.hypot(b.x - va.c.x, b.z - va.c.z) + Math.max(0, b.y - va.c.y) * 3 ? v : b));
    const ring = sv.filter((v) => v.distanceTo(near) < 0.012), sc = ring.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / ring.length);
    const top = sc.clone().lerp(near, 0.6), vaIn = va.c.clone().addScaledVector(va.dir, -0.004);
    const m1 = top.clone().lerp(va.c, 0.35).add(new THREE.Vector3(0, 0, -0.002)), m2 = top.clone().lerp(va.c, 0.7);
    out.push(tube([sc, top, m1, m2, va.c, vaIn], (t) => lerp(va.r * 1.08, va.r, t), `GEN-VA-${side}`, `${S} vertebral artery, first part`));
  }
  return out;
}
for (const d of ['body', 'body-female']) {
  const dir = path.join(ROOT, 'public', d), manPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manPath)) continue;
  const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
  const { info, parts } = readPack(dir, man, 'arteries');
  const add = bridges(parts);
  writePack(dir, info, [...parts, ...add]);
  fs.writeFileSync(manPath, JSON.stringify(man));
  console.log(`${d}: added ${add.map((p) => p.name).join('; ')}`);
}
