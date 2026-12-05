// Vessel and valve check: are the arteries and veins across the whole body (public/body, BodyParts3D) joined up, and
// do the heart valves sit in their rings?
//
//   node scripts/check-vessels.mjs                 # prints a summary, exits 1 if anything fails
//   node scripts/check-vessels.mjs --json out.json # also writes every finding
//   node scripts/check-vessels.mjs --female         # the female body (public/body-female)
//
// For every artery and vein mesh it measures (vertex to vertex, after welding BodyParts3D's repeated vertices):
//   - pieces: how many separate pieces the mesh is made of (a vessel should be one tube; tiny specks are ignored);
//   - joined: the smallest gap to any other vessel of the same kind (arteries to arteries, veins to veins). A vessel
//     always meets at least its parent; one more than GAP_CM from every other vessel is "floating" (fail), more than
//     NEAR_CM is a warning;
//   - the network: vessels that touch form groups; every group that is not joined to the heart's main tree (aorta /
//     venae cavae / pulmonary vessels / portal vein) is listed. BodyParts3D leaves out many small vessels, so groups
//     that end in a gap are expected in places (hands, feet, brain); they are listed for a person to judge.
// Valves: every cusp or leaflet must touch its ring (aortic root, pulmonary trunk or ventricle wall) and its
// neighbours; papillary muscles must touch the ventricle wall.
// This checks that parts are whole and joined, not that they look right or follow the right course.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const NEAR_CM = 0.3, GAP_CM = 0.8, SPECK = 12;
const BODY = process.argv.includes('--female') ? 'body-female' : 'body';
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', BODY, 'manifest.json'), 'utf8'));
function pack(id) {
  const info = man.packs.find((p) => p.id === id);
  let raw = fs.readFileSync(path.join(ROOT, 'public', BODY, info.file));
  if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
  const b = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), L = info.layout;
  const q = new Uint16Array(b, L.pos, info.nv * 3), idx = new Uint16Array(b, L.idx, info.nt * 3);
  const parts = [], seen = new Set();
  for (const p of info.parts) {
    const sig = `${p.vc}:${p.tc}:${p.c.join()}`; if (seen.has(sig)) continue; seen.add(sig); // BP3D repeats some parts
    const pos = new Float32Array(p.vc * 3);
    for (let i = 0; i < p.vc * 3; i++) { const k = i % 3; pos[i] = (info.min[k] + (q[p.v0 * 3 + i] / 65535) * (info.max[k] - info.min[k])) * 100; }
    parts.push({ pack: id, id: p.id, name: p.name, pos, idx: idx.subarray(p.t0 * 3, (p.t0 + p.tc) * 3) });
  }
  return parts;
}
// pieces of one mesh (union-find over triangles, with welded positions)
function pieces(m) {
  const n = m.pos.length / 3, par = new Int32Array(n).map((_, i) => i);
  const f = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  const u = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
  const at = new Map();
  for (let i = 0; i < n; i++) { const k = `${Math.round(m.pos[i * 3] * 200)},${Math.round(m.pos[i * 3 + 1] * 200)},${Math.round(m.pos[i * 3 + 2] * 200)}`; const j = at.get(k); if (j === undefined) at.set(k, i); else u(i, j); }
  for (let t = 0; t < m.idx.length; t += 3) { u(m.idx[t], m.idx[t + 1]); u(m.idx[t], m.idx[t + 2]); }
  const size = new Map(); for (let i = 0; i < n; i++) { const r = f(i); size.set(r, (size.get(r) || 0) + 1); }
  return [...size.values()].filter((s) => s >= SPECK).length;
}
// smallest vertex gap from each mesh to every other mesh nearby (spatial hash, cell = GAP_CM)
function gaps(list) {
  const C = GAP_CM, h = new Map(), key = (x, y, z) => `${x},${y},${z}`;
  list.forEach((m, mi) => { for (let i = 0; i < m.pos.length; i += 3) { const k = key(Math.floor(m.pos[i] / C), Math.floor(m.pos[i + 1] / C), Math.floor(m.pos[i + 2] / C)); let c = h.get(k); if (!c) h.set(k, (c = [])); c.push(mi, i); } });
  const near = list.map(() => new Map()); // mesh -> (other mesh -> gap)
  list.forEach((m, mi) => {
    for (let i = 0; i < m.pos.length; i += 3) {
      const x = m.pos[i], y = m.pos[i + 1], z = m.pos[i + 2], cx = Math.floor(x / C), cy = Math.floor(y / C), cz = Math.floor(z / C);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        const c = h.get(key(cx + dx, cy + dy, cz + dz)); if (!c) continue;
        for (let k = 0; k < c.length; k += 2) {
          const oj = c[k]; if (oj === mi) continue; const o = list[oj].pos, j = c[k + 1];
          const d = Math.hypot(o[j] - x, o[j + 1] - y, o[j + 2] - z); if (d > C) continue;
          const prev = near[mi].get(oj); if (prev === undefined || d < prev) near[mi].set(oj, d);
        }
      }
    }
  });
  return near;
}
const out = { vessels: [], groups: [], valves: [] };
let fails = 0, warns = 0;
// the heart's own walls count as something to join: the pulmonary veins and some cardiac veins open straight into it
const walls = pack('organs').filter((m) => /^Wall of (ventricle|left atrium|right atrium)$/.test(m.name)).map((m) => ({ ...m, anchor: true }));
for (const kind of ['arteries', 'veins']) {
  const list = [...pack(kind), ...walls], near = gaps(list);
  list.forEach((m, i) => {
    if (m.anchor) return;
    const g = Math.min(...near[i].values(), Infinity), p = pieces(m);
    const status = g > GAP_CM ? 'FLOATING' : g > NEAR_CM ? 'near' : 'ok';
    if (status === 'FLOATING') fails++; else if (status === 'near') warns++;
    out.vessels.push({ kind, id: m.id, name: m.name, pieces: p, gap: Number.isFinite(g) ? +g.toFixed(2) : null, status });
  });
  // network groups: meshes joined within NEAR_CM
  const par = list.map((_, i) => i), f = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  near.forEach((mp, i) => { for (const [j, d] of mp) if (d <= NEAR_CM) par[f(i)] = f(j); });
  const grp = new Map(); list.forEach((m, i) => { const r = f(i); if (!grp.has(r)) grp.set(r, []); grp.get(r).push(m.name); });
  for (const [r, names] of grp) if (names.every((n) => /^Wall of/.test(n))) grp.delete(r);
  const MAIN = kind === 'arteries' ? /^(Ascending aorta|Arch of aorta|Pulmonary trunk|Abdominal aorta|Wall of ventricle)$/ : /^(Superior vena cava|Inferior vena cava|Hepatic portal vein|Wall of (left|right) atrium|Wall of ventricle)$/;
  for (const names of grp.values()) { const v = names.filter((n) => !/^Wall of/.test(n)); out.groups.push({ kind, main: names.some((n) => MAIN.test(n)), size: v.length, names: [...new Set(v)] }); }
}
// valves
const organs = pack('organs'), muscles = pack('muscles').filter((m) => /papillary/.test(m.name)), arts = pack('arteries').filter((m) => /^(Ascending aorta|Pulmonary trunk)$/.test(m.name));
const heart = [...organs.filter((m) => /valve|^Wall of/.test(m.name)), ...muscles, ...arts];
const hn = gaps(heart), idOf = (re) => heart.map((m, i) => (re.test(m.name) ? i : -1)).filter((i) => i >= 0);
const RULES = [
  [/cusp of aortic valve$/, /^(Ascending aorta|Wall of ventricle)$/, /cusp of aortic valve$/],
  [/cusp of pulmonary valve$/, /^(Pulmonary trunk|Wall of ventricle)$/, /cusp of pulmonary valve$/],
  [/leaflet of mitral valve$/, /^(Wall of ventricle|Wall of left atrium)$/, /leaflet of mitral valve$/],
  [/leaflet of tricuspid valve$/, /^(Wall of ventricle|Wall of right atrium)$/, /leaflet of tricuspid valve$/],
  [/papillary muscle/, /^Wall of ventricle$/, null],
];
for (const [who, ring, mates] of RULES) for (const i of idOf(who)) {
  const g = (ids) => Math.min(...ids.map((j) => hn[i].get(j) ?? Infinity));
  const gr = g(idOf(ring)), gm = mates ? g(idOf(mates).filter((j) => j !== i)) : 0;
  const status = gr > GAP_CM || gm > GAP_CM ? 'FAIL' : gr > NEAR_CM || gm > NEAR_CM ? 'near' : 'ok';
  if (status === 'FAIL') fails++; else if (status === 'near') warns++;
  out.valves.push({ name: heart[i].name, ring: Number.isFinite(gr) ? +gr.toFixed(2) : null, neighbours: mates ? (Number.isFinite(gm) ? +gm.toFixed(2) : null) : '-', pieces: pieces(heart[i]), status });
}
const fmt = (v) => (v === null ? `> ${GAP_CM}` : v);
for (const kind of ['arteries', 'veins']) {
  const vs = out.vessels.filter((v) => v.kind === kind), gs = out.groups.filter((g) => g.kind === kind);
  console.log(`\n${kind.toUpperCase()}: ${vs.length} vessels; ok ${vs.filter((v) => v.status === 'ok').length}, near ${vs.filter((v) => v.status === 'near').length}, floating ${vs.filter((v) => v.status === 'FLOATING').length}; in more than one piece ${vs.filter((v) => v.pieces > 1).length}`);
  for (const v of vs.filter((v) => v.status !== 'ok')) console.log(`  ${v.status.padEnd(8)} ${v.name} (gap ${fmt(v.gap)} cm)`);
  for (const v of vs.filter((v) => v.pieces > 1)) console.log(`  pieces=${v.pieces} ${v.name}`);
  console.log(`  ${gs.length} connected groups; main tree ${gs.filter((g) => g.main).map((g) => g.size).join(', ')} vessels; others:`);
  for (const g of gs.filter((g) => !g.main).sort((a, b) => b.size - a.size)) console.log(`    ${g.size}: ${g.names.slice(0, 6).join('; ')}${g.names.length > 6 ? '; ...' : ''}`);
}
console.log('\nVALVES AND PAPILLARY MUSCLES');
for (const v of out.valves) console.log(`  ${v.status.padEnd(4)} ${v.name}: ring ${fmt(v.ring)} cm, neighbours ${fmt(v.neighbours)} cm, pieces ${v.pieces}`);
console.log(`\n${fails} fail, ${warns} warning`);
const j = process.argv.indexOf('--json'); if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify(out, null, 1));
process.exit(fails ? 1 : 0);
