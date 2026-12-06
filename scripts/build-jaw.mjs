// Builds public/jaw/ for the Jaw Joint (TMJ) page: a subset of public/head/ holding only the skull, jaw, teeth, hyoid and top two neck bones
// (no brain, eyes, vessels or skin; the jaw joint discs and chewing muscles are modelled in src/jaw.js). The meshes are copied byte for byte (same format, see writeAnatomy in build-lib.mjs and loadAnatomy in src/main.js).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC = path.resolve('public/head'), OUT = path.resolve('public/jaw');
const KEEP = /^(frontal_bone|right_parietal_bone|left_parietal_bone|right_temporal_bone|left_temporal_bone|occipital_bone|sphenoid_bone|ethmoid_bone|nasal_bones|maxilla|right_zygomatic_bone|left_zygomatic_bone|palatine_bones|vomer|lacrimal_bones|mandible|upper_teeth|lower_teeth|hyoid|c1|c2)$/;
const man = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
const raw = zlib.gunzipSync(fs.readFileSync(path.join(SRC, 'anatomy.dat')));
const list = man.meshes.filter((m) => KEEP.test(m.id));
// every mesh's streams sit together in one span of the file: [first offset, start of the next mesh)
const starts = man.meshes.map((m) => m.pos).concat(raw.length);
const chunks = [], meshes = []; let off = 0;
for (const m of list) {
  const i = man.meshes.indexOf(m), a = m.pos, b = starts[i + 1];
  const out = { ...m };
  for (const k of ['pos', 'nrm', 'ao', 'idx', 'uv', 'tint']) if (out[k] !== undefined) { if (out[k] < a || out[k] >= b) throw new Error(`${m.id} ${k} outside its span`); out[k] = out[k] - a + off; }
  chunks.push(raw.subarray(a, b)); off += b - a; meshes.push(out);
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'anatomy.dat'), zlib.gzipSync(Buffer.concat(chunks), { level: 9 }));
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ ...man, meshes }));
console.log(`${meshes.length} meshes, ${(off / 1e6).toFixed(2)} MB raw, ${(fs.statSync(path.join(OUT, 'anatomy.dat')).size / 1e6).toFixed(2)} MB gzip`);
