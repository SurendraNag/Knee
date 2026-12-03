// Attachment check: does every tendon, ligament and muscle actually reach the bone (or muscle) it should?
//
//   node scripts/check-attachments.mjs            # prints a table, exits 1 if any attachment has a gap
//   node scripts/check-attachments.mjs --json out.json   # also writes contact points (for the close-up shots)
//
// How it works: each structure is decoded from public/<model>/anatomy.dat. For a two-ended structure its
// long axis is found (principal axis), and the vertices in the end 15 % at each end form the two "end caps".
// The smallest surface-to-surface distance from each end cap to the expected parts (scripts/attachment-spec.mjs)
// is measured. Ends are matched to targets in whichever order fits best, so the spec need not know which way
// round the mesh was built. A gap over GAP_CM fails, over NEAR_CM is a warning.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { SPEC } from './attachment-spec.mjs';

const ROOT = process.env.ATT_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const NEAR_CM = 0.25, GAP_CM = 0.6, CAP = 0.15;

export function loadModel(dir) {
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', dir, 'manifest.json'), 'utf8'));
  let buf = fs.readFileSync(path.join(ROOT, 'public', dir, 'anatomy.dat'));
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const bin = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const v2 = man.version >= 2;
  const unplanar = (off, n, T) => { const w = T.BYTES_PER_ELEMENT, src = new Uint8Array(bin, off, n * w), out = new T(n), dst = new Uint8Array(out.buffer); for (let b = 0; b < w; b++) { const base = b * n; for (let i = 0; i < n; i++) dst[i * w + b] = src[base + i]; } return out; };
  const meshes = {};
  for (const m of man.meshes) {
    const n = m.count;
    let q;
    if (v2) { q = unplanar(m.pos, n * 3, Uint16Array); for (let i = 3; i < q.length; i++) q[i] += q[i - 3]; } else q = new Uint16Array(bin.slice(m.pos, m.pos + n * 6));
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) { const a = i % 3; pos[i] = m.min[a] + (q[i] / 65535) * (m.max[a] - m.min[a]); }
    let idx;
    if (v2) { const zz = unplanar(m.idx, m.icount, Uint32Array); idx = new Uint32Array(m.icount); let p = 0; for (let k = 0; k < m.icount; k++) { const z = zz[k]; p += (z >>> 1) ^ -(z & 1); idx[k] = p; } }
    else idx = m.idx16 ? new Uint16Array(bin.slice(m.idx, m.idx + m.icount * 2)) : new Uint32Array(bin.slice(m.idx, m.idx + m.icount * 4));
    meshes[m.id] = { id: m.id, pos, idx, n };
  }
  return meshes;
}

// ---- triangle grid for nearest-surface queries
const CELL = 0.5;
function grid(mesh) {
  if (mesh.grid) return mesh.grid;
  const g = new Map(), { pos, idx } = mesh;
  for (let t = 0; t < idx.length; t += 3) {
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) { const v = pos[idx[t + k] * 3 + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    for (let x = Math.floor(lo[0] / CELL); x <= Math.floor(hi[0] / CELL); x++)
      for (let y = Math.floor(lo[1] / CELL); y <= Math.floor(hi[1] / CELL); y++)
        for (let z = Math.floor(lo[2] / CELL); z <= Math.floor(hi[2] / CELL); z++) {
          const key = `${x},${y},${z}`; let c = g.get(key); if (!c) g.set(key, (c = [])); c.push(t);
        }
  }
  return (mesh.grid = g);
}
function closestOnTri(p, a, b, c, out) { // Ericson, Real-Time Collision Detection 5.1.5
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const set = (s, u, v) => { for (let i = 0; i < 3; i++) out[i] = a[i] + s * ab[i] + u * 0 + v * ac[i]; return out; };
  const d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return set(0, 0, 0);
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return set(1, 0, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return set(d1 / (d1 - d3), 0, 0);
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return set(0, 0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return set(0, 0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); for (let i = 0; i < 3; i++) out[i] = b[i] + w * (c[i] - b[i]); return out; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; for (let i = 0; i < 3; i++) out[i] = a[i] + ab[i] * v + ac[i] * w; return out;
}
// nearest surface point on `mesh` to p, searching up to `reach` cm; null if none that close
function nearest(mesh, p, reach) {
  const g = grid(mesh), { pos, idx } = mesh, r = Math.ceil(reach / CELL);
  const cx = Math.floor(p[0] / CELL), cy = Math.floor(p[1] / CELL), cz = Math.floor(p[2] / CELL);
  let best = reach * reach, bp = null; const seen = new Set(), tmp = [0, 0, 0];
  const V = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) for (let z = cz - r; z <= cz + r; z++) {
    const c = g.get(`${x},${y},${z}`); if (!c) continue;
    for (const t of c) {
      if (seen.has(t)) continue; seen.add(t);
      closestOnTri(p, V(idx[t]), V(idx[t + 1]), V(idx[t + 2]), tmp);
      const d = (tmp[0] - p[0]) ** 2 + (tmp[1] - p[1]) ** 2 + (tmp[2] - p[2]) ** 2;
      if (d < best) { best = d; bp = [...tmp]; }
    }
  }
  return bp ? { d: Math.sqrt(best), q: bp } : null;
}
// brute-force vertex distance for far gaps (only used when nothing is within reach)
function farVertex(mesh, pts) {
  let best = Infinity, bp = null, bq = null;
  for (const p of pts) for (let i = 0; i < mesh.n; i += 2) {
    const d = (mesh.pos[i * 3] - p[0]) ** 2 + (mesh.pos[i * 3 + 1] - p[1]) ** 2 + (mesh.pos[i * 3 + 2] - p[2]) ** 2;
    if (d < best) { best = d; bp = p; bq = [mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]]; }
  }
  return { d: Math.sqrt(best), p: bp, q: bq };
}
// smallest gap from a set of points to any of the target meshes
function gap(models, pts, targets) {
  let best = { d: Infinity };
  if (pts.length > 900) { const step = pts.length / 900; pts = Array.from({ length: 900 }, (_, i) => pts[Math.floor(i * step)]); }
  for (const id of targets) {
    const m = models[id]; if (!m) { best.missing = (best.missing || []).concat(id); continue; }
    for (const p of pts) { const r = nearest(m, p, Math.min(1, best.d)); if (r && r.d < best.d) best = { d: r.d, p, q: r.q, to: id }; }
  }
  if (best.d === Infinity) {
    for (const id of targets) { const m = models[id]; if (!m) continue; const step = Math.max(1, Math.floor(pts.length / 400)); const r = farVertex(m, pts.filter((_, i) => i % step === 0)); if (r.d < best.d) best = { ...r, to: id }; }
  }
  return best;
}
// share of the points that lie within 3 mm of a target: how much of the end actually meets it
function cover(models, pts, targets) {
  if (pts.length > 600) { const step = pts.length / 600; pts = Array.from({ length: 600 }, (_, i) => pts[Math.floor(i * step)]); }
  let k = 0;
  for (const p of pts) if (targets.some((id) => models[id] && nearest(models[id], p, 0.3))) k++;
  return k / pts.length;
}
function endCaps(m) {
  const n = m.n, P = m.pos; const c = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) c[a] += P[i * 3 + a] / n;
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) { const d = [P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += d[a] * d[b]; }
  let v = [1, 1, 1]; for (let it = 0; it < 60; it++) { const w = [0, 1, 2].map((a) => C[a][0] * v[0] + C[a][1] * v[1] + C[a][2] * v[2]); const l = Math.hypot(...w); v = w.map((x) => x / l); }
  const t = new Float32Array(n); let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { t[i] = (P[i * 3] - c[0]) * v[0] + (P[i * 3 + 1] - c[1]) * v[1] + (P[i * 3 + 2] - c[2]) * v[2]; lo = Math.min(lo, t[i]); hi = Math.max(hi, t[i]); }
  const L = hi - lo, A = [], B = [];
  for (let i = 0; i < n; i++) { const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; if (t[i] < lo + CAP * L) A.push(p); else if (t[i] > hi - CAP * L) B.push(p); }
  return { A, B, axis: v, length: L };
}
const allPts = (m) => { const o = []; for (let i = 0; i < m.n; i++) o.push([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]); return o; };
const split = (s) => (s ? s.split('|') : null);
const grade = (d) => (d <= NEAR_CM ? 'ok' : d <= GAP_CM ? 'near' : 'GAP');

export function checkModel(dir) {
  const models = loadModel(dir), out = [];
  for (const [id, spec] of Object.entries(SPEC[dir] || {})) {
    const m = models[id];
    if (!m) { out.push({ model: dir, id, ends: [{ end: '-', status: 'GAP', note: 'structure not in model' }] }); continue; }
    const ends = [];
    if (typeof spec === 'string') {
      const [kind, list] = spec.split(':'), pts = allPts(m);
      const groups = kind === 'both' ? list.split(',').map(split) : [split(list)];
      for (const tg of groups) { const r = gap(models, pts, tg); ends.push({ end: kind === 'both' ? tg.join('|') : 'contact', want: tg, ...r, status: grade(r.d) }); }
    } else {
      const two = spec.lr || spec.parts || spec;
      const sub = (keep) => { // the triangles for which keep(triangle) holds, as a mesh of their own
        const I = []; for (let t = 0; t < m.idx.length; t += 3) if (keep(t)) I.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]);
        const used = [...new Set(I)], P = new Float32Array(used.length * 3); used.forEach((v, i) => P.set(m.pos.subarray(v * 3, v * 3 + 3), i * 3));
        const remap = new Map(used.map((v, i) => [v, i]));
        return { pos: P, idx: Uint32Array.from(I, (v) => remap.get(v)), n: used.length };
      };
      let halves = [['', m]];
      if (spec.lr) halves = [['R', sub((t) => m.pos[m.idx[t] * 3] < 0)], ['L', sub((t) => m.pos[m.idx[t] * 3] >= 0)]];
      if (spec.parts) { // one mesh made of separate bands (a fan of ligaments): check each band
        const par = Int32Array.from({ length: m.n }, (_, i) => i), f = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
        for (let t = 0; t < m.idx.length; t += 3) { par[f(m.idx[t + 1])] = f(m.idx[t]); par[f(m.idx[t + 2])] = f(m.idx[t]); }
        // bands built by sweeps also have welded end caps: join vertices at the same spot
        const key = new Map(); for (let i = 0; i < m.n; i++) { const k = `${m.pos[i * 3].toFixed(3)},${m.pos[i * 3 + 1].toFixed(3)},${m.pos[i * 3 + 2].toFixed(3)}`; if (key.has(k)) par[f(i)] = f(key.get(k)); else key.set(k, i); }
        const roots = new Map(); for (let i = 0; i < m.n; i++) { const r = f(i); roots.set(r, (roots.get(r) || 0) + 1); }
        halves = [...roots].filter(([, c]) => c > m.n * 0.05).map(([r], k) => ['band ' + (k + 1), sub((t) => f(m.idx[t]) === r)]);
      }
      for (const [side, mm] of halves) {
        const { A, B } = endCaps(mm);
        const [ta, tb] = two.map(split);
        const gA = (t) => (t ? gap(models, A, t) : null), gB = (t) => (t ? gap(models, B, t) : null);
        const o1 = [gA(ta), gB(tb)], o2 = [gB(ta), gA(tb)];
        const worst = (o) => Math.max(...o.map((r) => (r ? r.d : 0)));
        const best = worst(o1) <= worst(o2) ? o1 : o2;
        ['origin', 'insertion'].forEach((name, k) => {
          const t = k ? tb : ta, r = best[k], nm = side ? `${name} ${side}` : name;
          if (!t) ends.push({ end: nm, status: 'skip', note: 'outside this model' });
          else ends.push({ end: nm, want: t, ...r, cover: cover(models, (best === o1) === !k ? A : B, t), status: grade(r.d) });
        });
      }
    }
    out.push({ model: dir, id, ends });
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('check-attachments.mjs')) {
  const ji = process.argv.indexOf('--json'), only = process.argv.find((a) => a.startsWith('--model='));
  const dirs = only ? [only.slice(8)] : Object.keys(SPEC);
  const all = []; let bad = 0, warn = 0, n = 0;
  for (const dir of dirs) {
    const rows = checkModel(dir); all.push(...rows);
    console.log(`\n== ${dir}`);
    for (const r of rows) for (const e of r.ends) {
      if (e.status === 'skip') continue; n++;
      if (e.status === 'GAP') bad++; else if (e.status === 'near') warn++;
      const mark = e.status === 'ok' ? '  ok ' : e.status === 'near' ? ' near' : '**GAP';
      console.log(`${mark} ${r.id.padEnd(32)} ${e.end.padEnd(10)} ${(e.d === undefined ? '' : (e.d * 10).toFixed(1) + ' mm').padStart(9)}  ${e.cover === undefined ? '     ' : (Math.round(e.cover * 100) + '%').padStart(5)} -> ${e.to || (e.want || []).join('|')}${e.note ? '  ' + e.note : ''}${e.missing ? '  (missing: ' + e.missing.join(',') + ')' : ''}`);
    }
  }
  console.log(`\n${n} attachments checked: ${n - bad - warn} touching, ${warn} near (${NEAR_CM * 10}-${GAP_CM * 10} mm), ${bad} with a gap`);
  if (ji > 0) fs.writeFileSync(process.argv[ji + 1], JSON.stringify(all, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
  process.exit(bad ? 1 : 0);
}
