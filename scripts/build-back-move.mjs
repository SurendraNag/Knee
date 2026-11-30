// Builds public/back-move/ for the Back Pain and Sciatica page (back-move.html): the spine page's vertebrae, sacrum, hip
// bones, discs, spinal cord and nerve roots, the back and hip-flexor muscles from
// public/spine/, and the right leg's bones, hamstrings, buttock muscles and leg nerves from public/anatomy/ (the page
// mirrors them for the left leg). The meshes are copied byte for byte (same format, see writeAnatomy in build-lib.mjs and
// loadAnatomy in src/main.js); leg meshes get the prefix leg_ and keep their own frame. legOffset in the manifest moves
// the leg frame onto the spine frame: the two hip bones are the same scan, so it is the difference of their box centres.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT = path.resolve('public/back-move');
const SPINE = /^(c\d|t\d+|l\d|sacrum|right_hip_bone|left_hip_bone|disc_.*|spinal_cord|nerve_roots|erector_spinae|deep_back_muscles|psoas|iliacus)$/;
const LEG = /^(femur|patella|tibia|fibula|talus|calcaneus|navicular|cuboid|cuneiforms|metatarsal_\d|toe_bones|semitendinosus|semimembranosus|biceps_femoris|gluteus_maximus|gluteus_medius|sciatic_nerve|tibial_nerve|common_fibular_nerve)$/;

function read(dir) {
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(dir, 'anatomy.dat')));
  return { man, raw, starts: man.meshes.map((m) => m.pos).concat(raw.length) };
}
// the box of one mesh's vertices (decoded: delta-coded, byte-planar 16-bit positions inside the mesh's min/max)
function box(src, m) {
  const n = m.count * 3, b = src.raw, q = new Uint16Array(n);
  for (let i = 0; i < n; i++) q[i] = b[m.pos + i] | (b[m.pos + n + i] << 8);
  for (let i = 3; i < n; i++) q[i] = (q[i] + q[i - 3]) & 0xffff;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) { const a = i % 3, v = m.min[a] + (q[i] / 65535) * (m.max[a] - m.min[a]); lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
  return lo.map((v, a) => (v + hi[a]) / 2);
}
const spine = read(path.resolve('public/spine')), leg = read(path.resolve('public/anatomy'));
const cS = box(spine, spine.man.meshes.find((m) => m.id === 'right_hip_bone')), cL = box(leg, leg.man.meshes.find((m) => m.id === 'hip_bone'));
const legOffset = cS.map((v, a) => +(v - cL[a]).toFixed(3));

const chunks = [], meshes = []; let off = 0;
for (const [src, re, prefix] of [[spine, SPINE, ''], [leg, LEG, 'leg_']]) {
  for (const m of src.man.meshes.filter((x) => re.test(x.id))) {
    const i = src.man.meshes.indexOf(m), a = m.pos, b = src.starts[i + 1];
    const out = { ...m, id: prefix + m.id };
    for (const k of ['pos', 'nrm', 'ao', 'idx', 'uv', 'tint']) if (out[k] !== undefined) { if (out[k] < a || out[k] >= b) throw new Error(`${m.id} ${k} outside its span`); out[k] = out[k] - a + off; }
    chunks.push(src.raw.subarray(a, b)); off += b - a; meshes.push(out);
  }
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'anatomy.dat'), zlib.gzipSync(Buffer.concat(chunks), { level: 9 }));
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ ...spine.man, legOffset, meshes }));
console.log(`${meshes.length} meshes, leg offset ${legOffset}, ${(off / 1e6).toFixed(2)} MB raw, ${(fs.statSync(path.join(OUT, 'anatomy.dat')).size / 1e6).toFixed(2)} MB gzip`);
