// Builds public/liver/ for the Liver Fibrosis page: the liver (its segments and caudate lobe), gallbladder, portal vein,
// hepatic veins, inferior vena cava and spleen, cut out of the whole-body packs in public/body/ (BodyParts3D 4.0,
// CC BY 4.0). Output frame: cm, centred on the liver, +X = the body's left, +Y up, +Z front (same axes as public/body).
// liver.dat (gzip): per mesh Float32 positions, Int8 normals (padded to 4 bytes), Uint32 indices; offsets in manifest.json.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC = path.resolve('public/body'), OUT = path.resolve('public/liver');
const man = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
// group id -> list of [pack, test on the BodyParts3D name]
const GROUPS = {
  liver: ['veins', (n) => /^Hepatovenous segment/.test(n)],
  caudate: ['organs', (n) => n === 'Caudate lobe of liver'],
  gallbladder: ['organs', (n) => n === 'Gallbladder'],
  spleen: ['organs', (n) => n === 'Spleen'],
  portal: ['veins', (n) => /^(Hepatic portal vein|Left portal vein|Right portal vein|Trunk of (left|right) portal vein)$/.test(n)],
  hepvein: ['veins', (n) => /^(Right|Middle|Left) hepatic vein$/.test(n)],
  ivc: ['veins', (n) => n === 'Inferior vena cava'],
};
const bufs = {};
function packBuf(id) {
  if (bufs[id]) return bufs[id];
  const info = man.packs.find((p) => p.id === id);
  let raw = fs.readFileSync(path.join(SRC, info.file));
  if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
  const b = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), L = info.layout;
  return (bufs[id] = { info, pos: new Uint16Array(b, L.pos, info.nv * 3), nrm: new Int8Array(b, L.nrm, info.nv * 3), idx: new Uint16Array(b, L.idx, info.nt * 3) });
}
const meshes = [];
for (const [gid, [pk, test]] of Object.entries(GROUPS)) {
  const P = packBuf(pk), { info } = P, mn = info.min, mx = info.max;
  const seen = new Set();
  for (const part of info.parts) {
    if (!test(part.name)) continue;
    const sig = `${part.vc}:${part.tc}:${part.c.join()}`; if (seen.has(sig)) continue; seen.add(sig); // BP3D repeats some parts
    const pos = new Float32Array(part.vc * 3), nrm = new Int8Array(part.vc * 3), idx = new Uint32Array(part.tc * 3);
    for (let i = 0; i < part.vc; i++) for (let k = 0; k < 3; k++) {
      const j = (part.v0 + i) * 3 + k;
      pos[i * 3 + k] = (mn[k] + (P.pos[j] / 65535) * (mx[k] - mn[k])) * 100; // m -> cm
      nrm[i * 3 + k] = P.nrm[j];
    }
    for (let i = 0; i < part.tc * 3; i++) idx[i] = P.idx[part.t0 * 3 + i];
    meshes.push({ group: gid, id: part.id, name: part.name, pos, nrm, idx });
  }
}
// centre on the liver
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (const m of meshes) if (m.group === 'liver' || m.group === 'caudate') for (let i = 0; i < m.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.pos[i]); hi[i % 3] = Math.max(hi[i % 3], m.pos[i]); }
const c = lo.map((v, k) => (v + hi[k]) / 2);
for (const m of meshes) for (let i = 0; i < m.pos.length; i++) m.pos[i] -= c[i % 3];
const chunks = []; let off = 0; const list = [];
const push = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); const o = off; off += b.length + pad; return o; };
for (const m of meshes) list.push({ group: m.group, id: m.id, name: m.name, nv: m.pos.length / 3, nt: m.idx.length / 3, pos: push(m.pos), nrm: push(m.nrm), idx: push(m.idx) });
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'liver.dat'), zlib.gzipSync(Buffer.concat(chunks), { level: 9 }));
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ units: 'cm', source: man.source, credit: man.credit, size: hi.map((v, k) => +(v - lo[k]).toFixed(2)), meshes: list }));
console.log(list.map((m) => `${m.group} ${m.name} ${m.nv}`).join('\n'));
console.log(`size cm ${hi.map((v, k) => (v - lo[k]).toFixed(1))}; ${(fs.statSync(path.join(OUT, 'liver.dat')).size / 1e3).toFixed(0)} kB gzip`);
