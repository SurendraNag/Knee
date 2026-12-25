// Checks the athlete figure (the exercise body, public/figure/athlete.glb) in every exercise, at every position and half-way
// between positions, and takes a phone-sized picture of each position to look at (Suri, Dec 24 2026: "his face and body
// is not getting aligned", "it might be across all the exercises", "how do you make sure that you get this fixed
// permanently"). Run it after any change to the figure, its binding (scripts/build-figure.mjs), the rig (src/body-rig.js),
// the skinning (src/body-figure.js) or the exercise poses (src/body-exercises.js, src/exercise-anims.js):
//   npx vite --port 5179 &            (or: npx vite build && npx vite preview --port 5179 &)
//   node scripts/check-figure.cjs [--url http://localhost:5179] [--out figure-check] [--only bridge,clam] [--no-pictures]
// It exits with code 1 when a check fails. What it measures, on the skin exactly as drawn (the shader's skinning, run on
// the CPU by body-figure.js skinPoint):
//   binding   the face, jaw and ears follow the head only; nothing on the head follows the chest (done once)
//   stretch   skin triangles stretched or squashed far beyond their natural size (at rest, or in Meshy's stance, where the
//             model was made): tears, smears
//   folds     skin triangles turned over against their own body part (flaps of skin folding out at a bent joint)
//   neck      the head's angle to the chest within what a neck can do
//   mat       lying exercises: nothing sunk into the mat, the body not floating above it
// What it cannot catch (look at the pictures): limbs passing through each other or through props, a pose that is
// anatomically wrong for the exercise, colours and lighting, the camera framing on a real phone, texture faults.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const URL = arg('--url', 'http://localhost:5179'), OUT = arg('--out', 'figure-check'), ONLY = arg('--only', null), PICS = !process.argv.includes('--no-pictures');
// limits, set on Dec 24 2026 between the fixed figure (passes) and the one Suri saw the faults on (fails every exercise)
const LIMIT = {
  faceOffHead: 0.002, // share of the head's points (above the chin) with less than 95% head weight
  stretch: 2.6, squash: 0.25, // an edge counts as torn or squashed past these (its length / its natural length)
  // share of a region's triangles torn/squashed, and turned over. The hidden inner creases of a bent knee or hip and the
  // armpit hollow give up to about 2% on the good figure; the old one went to 4-5% on the legs, 0.6-0.9% on the head
  bad: { head: 0.003, trunk: 0.025, arms: 0.025, legs: 0.025 },
  folds: { head: 0.004, trunk: 0.025, arms: 0.025, legs: 0.025 },
  neckFlex: 65, neckExt: 50, neckSide: 45, neckTurn: 75, // degrees
  chinGap: 0.09, // metres, chin skin to upper-chest skin: 12.3 cm at rest, 9.8 cm with the bridge fixed, 8.2 cm when the face was crushed (Dec 25)
  sink: 0.012, float: 0.012, // metres past the mat top (after the soft parts' allowance)
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${URL}/exercises.html`, { timeout: 120000 });
  await page.waitForFunction(() => window.__ready, null, { timeout: 300000 });
  const ids = await page.evaluate(() => Object.keys(window.__body.exMode.anims));
  const list = ONLY ? ids.filter((id) => ONLY.split(',').includes(id)) : ids;
  const report = { when: new Date().toISOString(), limits: LIMIT, exercises: {} };
  let failed = 0;

  for (const id of list) {
    await page.goto(`${URL}/exercises.html?paused&ex=${id}`, { timeout: 120000 });
    await page.waitForFunction(() => window.__ready && window.__body.exMode.isOpen(), null, { timeout: 300000 });
    await page.waitForTimeout(800);
    const res = await page.evaluate(([LIMIT]) => {
      const { exMode } = window.__body, d = exMode._debug(), fig = d.fig, a = exMode.anims[d.cur.id];
      if (!fig) return { skip: 'no figure (female body or ?figure=0)' };
      const g = fig.mesh.geometry, I = g.index.array, W = fig.world, n = W.length / 3, segI = fig.segI, segW = fig.segW;
      const region = (s) => (s === 3 ? 'head' : s <= 2 ? 'trunk' : s <= 13 ? 'arms' : 'legs');
      const out = { states: [], fails: [] };
      // binding: points of the head (above the chin, by the rest shape) that are not held by the head
      if (!window.__figBind) {
        const J3 = d.rig.J[3]; let face = 0, off = 0;
        for (let i = 0; i < n; i++) {
          if (W[i * 3 + 1] < J3.y + 0.1 || Math.abs(W[i * 3]) > 0.11) continue; face++;
          let wh = 0; for (let k = 0; k < 4; k++) if (segI[i * 4 + k] === 3) wh += segW[i * 4 + k] / 255;
          if (wh < 0.95) off++;
        }
        window.__figBind = { face, off, share: off / Math.max(1, face) };
      }
      out.binding = window.__figBind;
      if (out.binding.share > LIMIT.faceOffHead) out.fails.push(`binding: ${(out.binding.share * 100).toFixed(1)}% of the head's points do not follow the head`);
      // rest edge lengths and normals, once
      if (!window.__figRest) {
        const L = new Float32Array(I.length), N0 = new Float32Array(I.length);
        for (let t = 0; t < I.length; t += 3) {
          for (let k = 0; k < 3; k++) { const p = I[t + k], q = I[t + (k + 1) % 3]; L[t + k] = Math.hypot(W[p * 3] - W[q * 3], W[p * 3 + 1] - W[q * 3 + 1], W[p * 3 + 2] - W[q * 3 + 2]); }
          const [p, q, r] = [I[t], I[t + 1], I[t + 2]], ux = W[q * 3] - W[p * 3], uy = W[q * 3 + 1] - W[p * 3 + 1], uz = W[q * 3 + 2] - W[p * 3 + 2], vx = W[r * 3] - W[p * 3], vy = W[r * 3 + 1] - W[p * 3 + 1], vz = W[r * 3 + 2] - W[p * 3 + 2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; N0[t] = nx / l; N0[t + 1] = ny / l; N0[t + 2] = nz / l;
        }
        const D = new Float32Array(I.length / 3), Nr = g.attributes.normal.array;
        for (let t = 0; t < I.length; t += 3) { const [p, q, r] = [I[t], I[t + 1], I[t + 2]], ex = Nr[p * 3] + Nr[q * 3] + Nr[r * 3], ey = Nr[p * 3 + 1] + Nr[q * 3 + 1] + Nr[r * 3 + 1], ez = Nr[p * 3 + 2] + Nr[q * 3 + 2] + Nr[r * 3 + 2]; D[t / 3] = (N0[t] * ex + N0[t + 1] * ey + N0[t + 2] * ez) / (Math.hypot(ex, ey, ez) || 1); }
        // the skin's other natural size: posed back into Meshy's stance, where the model was made (the rest stance squeezes
        // the armpits, so a raised arm only gives the skin its own size back)
        const Lm = new Float32Array(I.length), Q = new Float32Array(n * 3), q3 = new fig.mesh.position.constructor();
        d.pose(d.fit(), null); for (let i = 0; i < n; i++) { fig.skinPoint(i, q3); Q[i * 3] = q3.x; Q[i * 3 + 1] = q3.y; Q[i * 3 + 2] = q3.z; }
        for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const p = I[t + k], q = I[t + (k + 1) % 3]; Lm[t + k] = Math.hypot(Q[p * 3] - Q[q * 3], Q[p * 3 + 1] - Q[q * 3 + 1], Q[p * 3 + 2] - Q[q * 3 + 2]); }
        window.__figRest = { L, Lm, N0, D };
      }
      if (!window.__figChin) { // the chin: lowest front of the face, held by the head; the chest: the front of the upper trunk below the collarbones
        const J3 = d.rig.J[3], chin = [], chest = [];
        for (let i = 0; i < n; i++) {
          const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2], hw = segI[i * 4] === 3 ? segW[i * 4] / 255 : 0;
          if (hw > 0.95 && Math.abs(x - J3.x) < 0.04 && y > J3.y && y < J3.y + 0.07 && z > J3.z + 0.05) chin.push(i);
          if (segI[i * 4] === 2 && segW[i * 4] > 229 && Math.abs(x - J3.x) < 0.12 && y < J3.y - 0.06 && y > J3.y - 0.25 && z > J3.z + 0.02 && i % 3 === 0) chest.push(i);
        }
        window.__figChin = { chin, chest };
      }
      const { L, Lm } = window.__figRest, P = new Float32Array(n * 3), NN = new Float32Array(n * 3), v = new fig.mesh.position.constructor(), vn = v.clone();
      const lerp = (A, B, t) => { const o = {}; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) o[k] = (A[k] ?? 0) + ((B[k] ?? 0) - (A[k] ?? 0)) * t; return o; };
      const full = a.poses.map((p) => d.bodyFull(p.p));
      const states = [];
      full.forEach((f, i) => { states.push({ name: `position ${i + 1}`, v: f }); if (full.length > 1) states.push({ name: `between ${i + 1} and ${(i + 1) % full.length + 1}`, v: lerp(f, full[(i + 1) % full.length], 0.5) }); });
      const M3 = new (d.rig.M[0].constructor)(), R = Array.from({ length: 20 }, () => new (d.rig.M[0].constructor)());
      for (const st of states) {
        d.apply(st.v);
        for (let i = 0; i < n; i++) { fig.skinPoint(i, v, vn); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; NN[i * 3] = vn.x; NN[i * 3 + 1] = vn.y; NN[i * 3 + 2] = vn.z; }
        for (let s = 0; s < 20; s++) R[s].extractRotation(d.rig.M[s]);
        const reg = {}, R_ = (k) => (reg[k] ||= { tris: 0, ratios: [], bad: 0, folds: 0 }), where = new Map();
        const mark = (t, kind) => { const p = I[t], key = `${kind} ${segI[p * 4]} at ${[0, 1, 2].map((c) => (Math.round(W[p * 3 + c] * 20) / 20).toFixed(2)).join(',')}`; where.set(key, (where.get(key) || 0) + 1); };
        for (let t = 0; t < I.length; t += 3) {
          const s = segI[I[t] * 4], r = R_(region(s)); r.tris++;
          let worst = 1, bad = false;
          for (let k = 0; k < 3; k++) {
            const p = I[t + k], q = I[t + (k + 1) % 3]; if (L[t + k] < 1e-5) continue;
            const len = Math.hypot(P[p * 3] - P[q * 3], P[p * 3 + 1] - P[q * 3 + 1], P[p * 3 + 2] - P[q * 3 + 2]);
            const ratio = len > Math.max(L[t + k], Lm[t + k]) ? len / Math.max(L[t + k], Lm[t + k]) : len < Math.min(L[t + k], Lm[t + k]) ? len / Math.min(L[t + k], Lm[t + k]) : 1;
            if (Math.abs(Math.log(ratio)) > Math.abs(Math.log(worst))) worst = ratio;
            if ((ratio > LIMIT.stretch || ratio < LIMIT.squash) && L[t + k] > 0.002) bad = true;
          }
          if (t % 9 === 0) r.ratios.push(worst);
          if (bad) { r.bad++; mark(t, 'torn'); }
          // turned over: the drawn triangle faces against the skin's own (skinned) normals at its corners
          const [p, q, w] = [I[t], I[t + 1], I[t + 2]], ux = P[q * 3] - P[p * 3], uy = P[q * 3 + 1] - P[p * 3 + 1], uz = P[q * 3 + 2] - P[p * 3 + 2], vx = P[w * 3] - P[p * 3], vy = P[w * 3 + 1] - P[p * 3 + 1], vz = P[w * 3 + 2] - P[p * 3 + 2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const ex = NN[p * 3] + NN[q * 3] + NN[w * 3], ey = NN[p * 3 + 1] + NN[q * 3 + 1] + NN[w * 3 + 1], ez = NN[p * 3 + 2] + NN[q * 3 + 2] + NN[w * 3 + 2];
          const rest = window.__figRest.D[t / 3]; // the same test at rest: Meshy's own folds are not counted
          if (rest > -0.2 && nx * ex + ny * ey + nz * ez < -0.2 * Math.hypot(nx, ny, nz) * Math.hypot(ex, ey, ez) && L[t] > 0.002) { r.folds++; mark(t, 'fold'); }
        }
        const row = { state: st.name, regions: {}, where: [...where].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, c]) => `${k} (${c})`) };
        for (const [k, r] of Object.entries(reg)) {
          r.ratios.sort((x, y) => x - y);
          const q = (f) => r.ratios[Math.min(r.ratios.length - 1, Math.floor(f * r.ratios.length))];
          row.regions[k] = { squash: +q(0.0005).toFixed(3), stretch: +q(0.9995).toFixed(3), bad: +(r.bad / r.tris).toFixed(5), folds: +(r.folds / r.tris).toFixed(5) };
          if (r.bad / r.tris > LIMIT.bad[k]) out.fails.push(`${st.name}: ${k} skin torn or squashed (${(r.bad / r.tris * 100).toFixed(2)}% of triangles)`);
          if (r.folds / r.tris > LIMIT.folds[k]) out.fails.push(`${st.name}: ${k} skin folding over (${(r.folds / r.tris * 100).toFixed(2)}% of triangles)`);
        }
        // neck: the head's rotation from the upper trunk's, as flexion / side bend / turn
        M3.copy(R[2]).invert().multiply(R[3]); const e = M3.elements, deg = 180 / Math.PI; // columns: the head's x, y (up), z (front) in the trunk's frame
        row.neck = { flex: +(Math.atan2(-e[9], e[10]) * deg).toFixed(1), side: +(Math.asin(Math.max(-1, Math.min(1, e[1]))) * deg).toFixed(1), turn: +(Math.atan2(e[8], e[10]) * deg).toFixed(1) };
        if (row.neck.flex > LIMIT.neckFlex || -row.neck.flex > LIMIT.neckExt || Math.abs(row.neck.side) > LIMIT.neckSide || Math.abs(row.neck.turn) > LIMIT.neckTurn) out.fails.push(`${st.name}: head at an impossible angle to the chest (${JSON.stringify(row.neck)})`);
        // chin to chest: this muscular figure's chin meets the chest well before the neck's own limit (Suri Dec 25, bridge)
        { const { chin, chest } = window.__figChin; let m = Infinity;
          for (const i of chin) for (const j of chest) { const dd = (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2; if (dd < m) m = dd; }
          row.chinGap = +Math.sqrt(m).toFixed(4);
          if (row.chinGap < LIMIT.chinGap) out.fails.push(`${st.name}: chin pressed into the chest (${(row.chinGap * 100).toFixed(1)} cm apart)`); }
        // the mat
        if (d.cur.on?.mat != null) {
          let lo = Infinity; for (let i = 1; i < P.length; i += 3) if (P[i] < lo) lo = P[i];
          row.mat = { lowest: +(lo - 0.014).toFixed(4) };
          if (lo < 0.014 - 0.015 - LIMIT.sink) out.fails.push(`${st.name}: skin sunk ${((0.014 - lo) * 100).toFixed(1)} cm into the mat`);
          if (lo > 0.014 + LIMIT.float) out.fails.push(`${st.name}: body floating ${((lo - 0.014) * 100).toFixed(1)} cm above the mat`);
        }
        out.states.push(row);
      }
      d.apply(full[0]);
      return out;
    }, [LIMIT]);
    report.exercises[id] = res;
    if (res.fails?.length) failed++;
    console.log(`${res.fails?.length ? 'FAIL' : res.skip ? 'skip' : ' ok '}  ${id}${res.fails?.length ? '\n        ' + res.fails.slice(0, 6).join('\n        ') : ''}`);
    if (PICS && !res.skip) { // the positions as a phone shows them (the player's own camera), for a person to look at
      const n = await page.evaluate(() => window.__body.exMode.anims[window.__body.exMode._debug().cur.id].poses.length);
      for (let k = 0; k < n; k++) {
        await page.evaluate((k) => { const { exMode } = window.__body, d = exMode._debug(); d.apply(d.bodyFull(exMode.anims[d.cur.id].poses[k].p)); }, k);
        await page.waitForTimeout(250);
        await page.screenshot({ path: path.join(OUT, `${id}-${k + 1}.jpg`), type: 'jpeg', quality: 72 });
      }
    }
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  if (PICS) { // a contact sheet
    const rows = Object.keys(report.exercises).map((id) => { const r = report.exercises[id]; const imgs = fs.readdirSync(OUT).filter((f) => f.startsWith(id + '-') && f.endsWith('.jpg')).sort();
      return `<h3>${id} ${r.fails?.length ? '<b style="color:#c00">FAIL</b>' : 'ok'}</h3><p>${(r.fails || []).join('<br>')}</p>${imgs.map((f) => `<img src="${f}" width="195">`).join('')}`; }).join('\n');
    fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Figure check</title><body style="font:14px system-ui;background:#222;color:#eee">${rows}</body>`);
  }
  if (errs.length) console.log('page errors:\n  ' + errs.slice(0, 5).join('\n  '));
  console.log(`${list.length - failed} of ${list.length} exercises pass. Report: ${path.join(OUT, 'report.json')}${PICS ? `, pictures: ${path.join(OUT, 'index.html')}` : ''}`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
