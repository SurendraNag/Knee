// Close-up picture of every attachment measured by scripts/check-attachments.mjs.
//   node scripts/check-attachments.mjs --json att.json
//   npx vite preview --port 4173 &
//   node scripts/shoot-attachments.cjs att.json out-dir [only-id,...]
// For each end it shows the structure (full colour) and the bones of the model (bones and cartilage only,
// other soft tissue hidden), looking at the closest point between the structure and the part it should reach.
// A yellow dot marks that point on the structure, a cyan dot the nearest point on the target.
const { chromium } = require('playwright');
const fs = require('fs');
const PAGE = { anatomy: 'leg.html', shoulder: 'shoulder.html', hand: 'hand.html', spine: 'spine.html', head: 'head.html' };
(async () => {
  const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
  const only = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const index = [];
  for (const model of Object.keys(PAGE)) {
    const mine = rows.filter((r) => r.model === model && (!only || only.has(r.id)));
    if (!mine.length) continue;
    const page = await browser.newPage({ viewport: { width: 640, height: 480 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => console.log('pageerror:', e.message));
    await page.goto(`http://localhost:4173/${PAGE[model]}?vessels=0`);
    await page.waitForFunction(() => window.__ready, null, { timeout: 90000 });
    await page.evaluate(() => { const c = document.querySelector('canvas'); for (const el of document.querySelectorAll('body *')) if (el !== c && !el.contains(c)) el.style.visibility = 'hidden'; });
    for (const r of mine) for (const [k, e] of r.ends.entries()) {
      if (e.status === 'skip' || !e.p) continue;
      const name = `${model}-${r.id}-${k}`;
      await page.evaluate(({ id, e }) => {
        const K = window.__knee, T = K.THREE, M = K.meshes;
        for (const [mid, m] of Object.entries(M)) {
          const L = m.userData.info.layer;
          m.visible = mid === id || (e.want || []).includes(mid) || L >= 3;
          if (m.material) { m.material.transparent = false; m.material.opacity = 1; m.material.alphaHash = false; m.material.depthWrite = true; }
        }
        const scene = M[id].parent;
        for (const o of scene.children.filter((c) => c.userData.attMark)) scene.remove(o);
        const dot = (p, c) => { const s = new T.Mesh(new T.SphereGeometry(0.12, 16, 12), new T.MeshBasicMaterial({ color: c, depthTest: false })); s.position.set(...p); s.renderOrder = 99; s.userData.attMark = 1; scene.add(s); };
        dot(e.p, 0xffd400); dot(e.q, 0x00e5ff);
        // look at the meeting point from outside the target, square to the structure's own direction
        const p = new T.Vector3(...e.p), q = new T.Vector3(...e.q), mid = p.clone().add(q).multiplyScalar(0.5);
        const box = new T.Box3().setFromObject(M[e.to] || M[id]); const c = box.getCenter(new T.Vector3());
        const sb = new T.Box3().setFromObject(M[id]); const sc = sb.getCenter(new T.Vector3());
        let dir = mid.clone().sub(c); dir.y *= 0.3;
        const along = sc.clone().sub(mid); if (along.lengthSq() > 1e-6) { along.normalize(); dir.addScaledVector(along, -dir.dot(along)); }
        if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
        dir.normalize();
        K.controls.target.copy(mid); K.camera.position.copy(mid).addScaledVector(dir, 16); K.camera.near = 0.5; K.camera.updateProjectionMatrix(); K.controls.update();
      }, { id: r.id, e });
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 });
      index.push({ name, model, id: r.id, end: e.end, to: e.to, mm: Math.round(e.d * 100) / 10, cover: e.cover, status: e.status });
      process.stdout.write('.');
    }
    await page.close();
  }
  fs.writeFileSync(`${out}/index.json`, JSON.stringify(index));
  console.log(`\n${index.length} pictures`);
  await browser.close();
})();
