// Builds public/heart/ for the Heart page (heart.html): the heart walls, valves, papillary muscles, coronary arteries and
// cardiac veins, the great vessels (aorta, pulmonary arteries and veins, venae cavae) cut out of the whole-body packs in
// public/body/ (BodyParts3D 4.0, CC BY 4.0). Output frame: cm, centred on the ventricles, +X = the body's left, +Y up,
// +Z front (same axes as public/body).
// Every heart-wall and coronary vertex also gets the coronary artery that feeds it (territory: 0 LAD, 1 circumflex,
// 2 right coronary, 3 left main) and how far along that artery's tree it is (cm from the ostium, walked along the
// artery meshes), so the page can paint the muscle downstream of a blockage. The main course of each artery is saved
// as a centreline (for the blockage marker, stent and bypass grafts).
// heart.dat (gzip): per mesh Float32 positions, Int8 normals (padded), Uint32 indices, then optional Uint8 territory and
// Float32 along-distance; offsets in manifest.json.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC = path.resolve('public/body'), OUT = path.resolve('public/heart');
const man = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
const LAD = /anterior interventricular|Diagonal branch of anterior descending|Septal branch of anterior interventricular/;
const GROUPS = {
  ventricles: ['organs', (n) => n === 'Wall of ventricle'],
  atria: ['organs', (n) => /^Wall of (left|right) atrium$/.test(n)],
  aorticValve: ['organs', (n) => /cusp of aortic valve$/.test(n)],
  pulmValve: ['organs', (n) => /cusp of pulmonary valve$/.test(n)],
  mitral: ['organs', (n) => /leaflet of mitral valve$/.test(n)],
  tricuspid: ['organs', (n) => /leaflet of tricuspid valve$/.test(n)],
  papillary: ['muscles', (n) => /papillary muscle/.test(n)],
  lm: ['arteries', (n) => n === 'Trunk of left coronary artery'],
  lad: ['arteries', (n) => LAD.test(n) && !/right posterior/.test(n)],
  lcx: ['arteries', (n) => /^Circumflex branch of left coronary artery$/.test(n)],
  rca: ['arteries', (n) => /right coronary artery|septal branch of right posterior interventricular/.test(n)],
  cveins: ['veins', (n) => /cardiac vein|Coronary sinus|interventricular vein|vein of left ventricle/.test(n)],
  aorta: ['arteries', (n) => /^(Ascending aorta|Arch of aorta|Descending aorta|Brachiocephalic artery|Left common carotid artery|Left subclavian artery)$/.test(n)],
  pulmArt: ['arteries', (n) => /^(Pulmonary trunk|Left pulmonary artery|Right pulmonary artery)$/.test(n)],
  pulmVein: ['veins', (n) => /pulmonary vein$/.test(n)],
  cavae: ['veins', (n) => /^(Superior vena cava|Inferior vena cava)$/.test(n)],
};
const TERR = { lad: 0, lcx: 1, rca: 2, lm: 3 };
const BOX = { lo: [-8, 120.5, -7], hi: [11, 143, 10] }; // cm, whole-body frame: crop the long vessels
const bufs = {};
function packBuf(id) {
  if (bufs[id]) return bufs[id];
  const info = man.packs.find((p) => p.id === id);
  let raw = fs.readFileSync(path.join(SRC, info.file));
  if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
  const b = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), L = info.layout;
  return (bufs[id] = { info, pos: new Uint16Array(b, L.pos, info.nv * 3), nrm: new Int8Array(b, L.nrm, info.nv * 3), idx: new Uint16Array(b, L.idx, info.nt * 3) });
}
const inBox = (x, y, z) => x >= BOX.lo[0] && x <= BOX.hi[0] && y >= BOX.lo[1] && y <= BOX.hi[1] && z >= BOX.lo[2] && z <= BOX.hi[2];
const meshes = [];
for (const [gid, [pk, test]] of Object.entries(GROUPS)) {
  const P = packBuf(pk), { info } = P, mn = info.min, mx = info.max;
  const seen = new Set();
  for (const part of info.parts) {
    if (!test(part.name)) continue;
    if (gid === 'cavae' && part.name === 'Inferior vena cava') { // two IVC parts: keep the one at the heart
      let top = -1e9; for (let i = 0; i < part.vc; i++) top = Math.max(top, (mn[1] + (P.pos[(part.v0 + i) * 3 + 1] / 65535) * (mx[1] - mn[1])) * 100);
      if (top < 125) continue;
    }
    const sig = `${part.vc}:${part.tc}:${part.c.join()}`; if (seen.has(sig)) continue; seen.add(sig);
    const P0 = new Float32Array(part.vc * 3), N0 = new Int8Array(part.vc * 3);
    for (let i = 0; i < part.vc; i++) for (let k = 0; k < 3; k++) {
      const j = (part.v0 + i) * 3 + k;
      P0[i * 3 + k] = (mn[k] + (P.pos[j] / 65535) * (mx[k] - mn[k])) * 100;
      N0[i * 3 + k] = P.nrm[j];
    }
    // crop: keep triangles whose centre is inside the box, then drop unused vertices
    const keep = [], map = new Int32Array(part.vc).fill(-1); let nv = 0;
    for (let t = 0; t < part.tc; t++) {
      const a = P.idx[(part.t0 + t) * 3], b = P.idx[(part.t0 + t) * 3 + 1], c = P.idx[(part.t0 + t) * 3 + 2];
      const cx = (P0[a * 3] + P0[b * 3] + P0[c * 3]) / 3, cy = (P0[a * 3 + 1] + P0[b * 3 + 1] + P0[c * 3 + 1]) / 3, cz = (P0[a * 3 + 2] + P0[b * 3 + 2] + P0[c * 3 + 2]) / 3;
      if (!inBox(cx, cy, cz)) continue;
      if (part.name === 'Descending aorta' && cy < 131.5) continue; // keep only its start: below, it hides the back of the heart
      for (const v of [a, b, c]) { if (map[v] < 0) map[v] = nv++; keep.push(map[v]); }
    }
    if (!keep.length) continue;
    const pos = new Float32Array(nv * 3), nrm = new Int8Array(nv * 3);
    for (let i = 0; i < part.vc; i++) if (map[i] >= 0) for (let k = 0; k < 3; k++) { pos[map[i] * 3 + k] = P0[i * 3 + k]; nrm[map[i] * 3 + k] = N0[i * 3 + k]; }
    meshes.push({ group: gid, id: part.id, name: part.name, pos, nrm, idx: Uint32Array.from(keep) });
  }
}

// ---------- the coronary tree: walk distances from each ostium along the artery meshes ----------
const cor = meshes.filter((m) => m.group in TERR);
const nodes = []; // {m, i, x,y,z}
for (const m of cor) { m.base = nodes.length; for (let i = 0; i < m.pos.length / 3; i++) nodes.push([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]); }
const adj = nodes.map(() => []);
// BodyParts3D meshes repeat a vertex where the normal changes: weld copies at the same place
{ const at = new Map(); nodes.forEach((p, i) => { const k = p.map((v) => Math.round(v * 200)).join(); const j = at.get(k); if (j === undefined) at.set(k, i); else { adj[i].push([j, 0]); adj[j].push([i, 0]); } }); }
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
for (const m of cor) for (let t = 0; t < m.idx.length; t += 3) for (let e = 0; e < 3; e++) {
  const a = m.base + m.idx[t + e], b = m.base + m.idx[t + (e + 1) % 3], w = d3(nodes[a], nodes[b]);
  adj[a].push([b, w]); adj[b].push([a, w]);
}
// separate branch meshes touch their parent: link the closest vertex pair of every two meshes that come within 6 mm
for (let i = 0; i < cor.length; i++) for (let j = i + 1; j < cor.length; j++) {
  const A = cor[i], B = cor[j]; let best = 1e9, ba = 0, bb = 0;
  for (let a = 0; a < A.pos.length / 3; a += 1) for (let b = 0; b < B.pos.length / 3; b += 1) {
    const d = Math.hypot(A.pos[a * 3] - B.pos[b * 3], A.pos[a * 3 + 1] - B.pos[b * 3 + 1], A.pos[a * 3 + 2] - B.pos[b * 3 + 2]);
    if (d < best) { best = d; ba = a; bb = b; }
  }
  if (best < 0.6) { const a = A.base + ba, b = B.base + bb; adj[a].push([b, best]); adj[b].push([a, best]); }
}
// ostia: the artery vertex nearest the aortic root
const aortaMesh = meshes.find((m) => m.name === 'Ascending aorta');
let aLo = 1e9; for (let i = 1; i < aortaMesh.pos.length; i += 3) aLo = Math.min(aLo, aortaMesh.pos[i]);
const root = [0, 0, 0]; let nr = 0;
for (let i = 0; i < aortaMesh.pos.length / 3; i++) if (aortaMesh.pos[i * 3 + 1] < aLo + 1.2) { root[0] += aortaMesh.pos[i * 3]; root[1] += aortaMesh.pos[i * 3 + 1]; root[2] += aortaMesh.pos[i * 3 + 2]; nr++; }
root.forEach((v, k) => (root[k] = v / nr));
function ostium(gid, nameTest) {
  let best = 1e9, bi = -1;
  for (const m of cor) if (m.group === gid && (!nameTest || nameTest.test(m.name))) for (let i = 0; i < m.pos.length / 3; i++) {
    const d = d3(nodes[m.base + i], root); if (d < best) { best = d; bi = m.base + i; }
  }
  return bi;
}
function dijkstra(src) {
  const dist = new Float64Array(nodes.length).fill(Infinity); dist[src] = 0;
  const heap = [[0, src]];
  const push = (x) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let s = i; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === i) break; [heap[s], heap[i]] = [heap[i], heap[s]]; i = s; } } return top; };
  heap.length = 0; push([0, src]);
  while (heap.length) { const [d, u] = pop(); if (d > dist[u]) continue; for (const [v, w] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; push([dist[v], v]); } }
  return dist;
}
const oL = ostium('lm'), oR = ostium('rca', /Trunk of right coronary/);
const dL = dijkstra(oL), dR = dijkstra(oR);
for (const m of cor) {
  m.terr = new Uint8Array(m.pos.length / 3).fill(TERR[m.group]);
  m.along = new Float32Array(m.pos.length / 3);
  for (let i = 0; i < m.along.length; i++) { const d = m.group === 'rca' ? dR[m.base + i] : dL[m.base + i]; m.along[i] = Number.isFinite(d) ? d : -1; }
  const bad = [...m.along].filter((v) => v < 0).length; if (bad) console.warn(`unreached ${m.name}: ${bad}`);
}
// fill unreachable (disconnected pieces) with the nearest reached vertex's distance
for (const m of cor) for (let i = 0; i < m.along.length; i++) if (m.along[i] < 0) {
  let best = 1e9, v = 0; const p = nodes[m.base + i];
  for (const n of cor) if (n.group === m.group || (m.group !== 'rca' && n.group !== 'rca')) for (let j = 0; j < n.along.length; j++) if (n.along[j] >= 0) { const d = d3(p, nodes[n.base + j]); if (d < best) { best = d; v = n.along[j] + d; } }
  m.along[i] = v;
}
// heart muscle: the nearest coronary vertex feeds it (left main counts with the LAD and circumflex)
const corPts = []; for (const m of cor) for (let i = 0; i < m.along.length; i++) corPts.push([...nodes[m.base + i], m.terr[i], m.along[i]]);
for (const m of meshes) if (m.group === 'ventricles' || m.group === 'atria' || m.group === 'papillary') {
  m.terr = new Uint8Array(m.pos.length / 3); m.along = new Float32Array(m.pos.length / 3);
  for (let i = 0; i < m.terr.length; i++) {
    const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]; let best = 1e9, bi = 0;
    for (let j = 0; j < corPts.length; j++) { if (corPts[j][3] === 3) continue; const d = d3(p, corPts[j]); if (d < best) { best = d; bi = j; } }
    m.terr[i] = corPts[bi][3]; m.along[i] = corPts[bi][4];
  }
}
// centreline of the main course of each artery: bin its main-trunk vertices by distance along (3 mm bins)
const MAIN = { lm: /Trunk of left coronary/, lad: /^Trunk of anterior interventricular/, lcx: /^Circumflex branch/, rca: /^Trunk of right coronary|^Posterior interventricular branch of right/ };
const centre = {};
for (const [gid, re] of Object.entries(MAIN)) {
  const bins = new Map();
  for (const m of cor) if (m.group === gid && re.test(m.name)) for (let i = 0; i < m.along.length; i++) {
    const k = Math.round(m.along[i] / 0.3); let b = bins.get(k); if (!b) bins.set(k, (b = [0, 0, 0, 0, 0]));
    b[0] += m.pos[i * 3]; b[1] += m.pos[i * 3 + 1]; b[2] += m.pos[i * 3 + 2]; b[3] += m.along[i]; b[4]++;
  }
  centre[gid] = [...bins.entries()].sort((a, b) => a[0] - b[0]).map(([, b]) => b.slice(0, 4).map((v) => v / b[4]));
}
// the circumflex main course: keep its longest monotone run (its pieces branch)
// (left as binned; the page uses the first ~70% for blockages)

// centre on the ventricles
const V = meshes.find((m) => m.group === 'ventricles');
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (let i = 0; i < V.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], V.pos[i]); hi[i % 3] = Math.max(hi[i % 3], V.pos[i]); }
const c = lo.map((v, k) => (v + hi[k]) / 2);
for (const m of meshes) for (let i = 0; i < m.pos.length; i++) m.pos[i] -= c[i % 3];
for (const g of Object.values(centre)) for (const p of g) for (let k = 0; k < 3; k++) p[k] = +(p[k] - c[k]).toFixed(3);
const rootC = root.map((v, k) => +(v - c[k]).toFixed(3));

const chunks = []; let off = 0; const list = [];
const push = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); const pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); const o = off; off += b.length + pad; return o; };
for (const m of meshes) {
  const e = { group: m.group, id: m.id, name: m.name, nv: m.pos.length / 3, nt: m.idx.length / 3, pos: push(m.pos), nrm: push(m.nrm), idx: push(m.idx) };
  if (m.terr) { e.terr = push(m.terr); e.along = push(m.along); }
  list.push(e);
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'heart.dat'), zlib.gzipSync(Buffer.concat(chunks), { level: 9 }));
const maxAlong = {}; for (const m of cor) maxAlong[m.group] = Math.max(maxAlong[m.group] || 0, ...m.along);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ units: 'cm', source: man.source, credit: man.credit, size: hi.map((v, k) => +(v - lo[k]).toFixed(2)), root: rootC, maxAlong, centre, meshes: list }));
const count = {}; for (const m of list) count[m.group] = (count[m.group] || 0) + 1;
console.log(count, maxAlong, Object.fromEntries(Object.entries(centre).map(([k, v]) => [k, v.length])));
console.log(`size cm ${hi.map((v, k) => (v - lo[k]).toFixed(1))}; ${(fs.statSync(path.join(OUT, 'heart.dat')).size / 1e3).toFixed(0)} kB gzip`);
