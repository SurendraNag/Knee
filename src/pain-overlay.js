// The patient's pain marks on an injury page (opened from a pain map with #pm=...; see pain-link.js).
// Draws the marks on this page's skin, lists them in the Injury panel, and for the chosen mark lists the common
// injuries on this page found nearest to it, re-ordered a little by how the patient describes the pain.
// The clinician picks one (or none): it is a shortlist to explain from, not a diagnosis.
import * as THREE from 'three';
import { unpack, TYPES, WHEN, STARTED, bitList } from './pain-link.js';

// pain colour, as on the pain map: yellow (mild) to deep red (worst)
const STOPS = [[0, 0xf7e26b], [3, 0xf5c542], [5, 0xf08c2e], [7, 0xe5484d], [10, 0x9e0f2e]];
export function levelColor(l) {
  for (let i = 1; i < STOPS.length; i++) if (l <= STOPS[i][0]) { const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i]; return new THREE.Color(ca).lerp(new THREE.Color(cb), (l - a) / (b - a)); }
  return new THREE.Color(STOPS.at(-1)[1]);
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LEVEL_WORD = (l) => (l === 0 ? 'no pain' : l <= 3 ? 'mild' : l <= 6 ? 'moderate' : l <= 8 ? 'severe' : 'very severe');

// injury types (numbers from T in injuries.js) grouped for the symptom hints
const TREATMENT = new Set([61, 62, 63, 64, 65, 66, 67, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110]);
const NERVE = new Set([51, 55]);
const LONG_STANDING = new Set([4, 14, 15, 26, 72, 77, 79, 81, 82, 83]); // tendinopathy, worn, stenosis, arthritis, cartilage
const SUDDEN = new Set([1, 2, 3, 11, 12, 13, 24, 25, 28, 31, 33, 34, 35, 41, 42]); // sprains and tears, breaks, dislocations, strains, bruises
// how far (cm) from the pain a condition still counts as "near"; the hand is small, the back is deep
const NEAR = { hand: 4.5, head: 6, shoulder: 7, leg: 7, spine: 10 };

export async function mountPainOverlay(ctx) {
  const m = location.hash.match(/^#pm=([A-Za-z0-9_-]+)/); if (!m) return null;
  let data;
  try { data = await unpack(m[1]); } catch (e) { console.error(e); ctx.toast('This pain map link could not be opened. It may be cut short.', 4500); return null; }
  if (!data.marks.length) return null;
  const { scene, camera, meshes, LIMB, COMMON, spotOn, applyCommon, flyTo, canvas } = ctx;
  const $ = (s) => document.querySelector(s);

  // ---- marks on the skin ----
  const skin = meshes.skin, group = new THREE.Group(); group.name = 'pain-marks'; scene.add(group);
  const _l = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
  function onSkin(p) { // nearest point on this page's skin, and the skin's outward normal there
    const v = new THREE.Vector3(...p);
    const g = skin?.geometry; if (!g?.boundsTree) return { p: v, n: new THREE.Vector3(0, 0, 1) };
    skin.updateMatrixWorld(); _l.copy(v); skin.worldToLocal(_l);
    const h = g.boundsTree.closestPointToPoint(_l); if (!h || h.distance > 5) return { p: v, n: v.clone().sub(new THREE.Vector3(...ctx.center)).normalize() };
    const idx = g.index, nr = g.attributes.normal, f = h.faceIndex * 3;
    const ia = idx ? idx.getX(f) : f, ib = idx ? idx.getX(f + 1) : f + 1, ic = idx ? idx.getX(f + 2) : f + 2;
    const n = _a.fromBufferAttribute(nr, ia).add(_b.fromBufferAttribute(nr, ib)).add(_c.fromBufferAttribute(nr, ic)).normalize().clone();
    return { p: skin.localToWorld(h.point.clone()), n: n.transformDirection(skin.matrixWorld) };
  }
  const disc = new THREE.CircleGeometry(1, 28);
  const marks = data.marks.map((k) => {
    const at = k.pts.map(onSkin);
    // the tag sits on the point nearest the middle of an area
    const mid = at.reduce((s, q) => s.add(q.p), new THREE.Vector3()).multiplyScalar(1 / at.length);
    let ai = 0, bd = Infinity; at.forEach((q, i) => { const d = q.p.distanceTo(mid); if (d < bd) { bd = d; ai = i; } });
    const color = levelColor(k.level);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: k.kind === 'area' ? 0.32 : 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
    const r = k.kind === 'area' ? Math.max(0.8, k.r * 0.8) : 1.1 * (LIMB === 'hand' ? 0.7 : 1);
    const inst = new THREE.InstancedMesh(disc, mat, at.length); inst.renderOrder = 5; inst.frustumCulled = false;
    const o = new THREE.Object3D();
    at.forEach((q, i) => { o.position.copy(q.p).addScaledVector(q.n, 0.12); o.lookAt(_l.copy(o.position).add(q.n)); o.scale.setScalar(r); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
    group.add(inst);
    if (k.kind === 'spot') { // a white ring so a small spot reads against red muscle
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.0, r * 1.25, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
      ring.position.copy(at[0].p).addScaledVector(at[0].n, 0.14); ring.lookAt(_l.copy(ring.position).add(at[0].n)); ring.renderOrder = 6; group.add(ring);
    }
    return { ...k, at, anchor: at[ai], color, mat };
  });

  // ---- number tags ----
  const layer = document.createElement('div'); layer.id = 'pain-tags'; layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = marks.map((k) => `<div class="ptag" style="background:#${k.color.getHexString()}">${k.n}</div>`).join('');
  $('#app').appendChild(layer);
  const _p = new THREE.Vector3();
  function update() {
    const els = layer.children, w = canvas.clientWidth, h = canvas.clientHeight, show = group.visible;
    marks.forEach((k, i) => {
      const el = els[i]; _p.copy(k.anchor.p).addScaledVector(k.anchor.n, 0.6).project(camera);
      const vis = show && _p.z < 1 && Math.abs(_p.x) < 1.1 && Math.abs(_p.y) < 1.1;
      el.style.display = vis ? '' : 'none';
      if (vis) { el.style.left = `${(_p.x * 0.5 + 0.5) * w}px`; el.style.top = `${(-_p.y * 0.5 + 0.5) * h}px`; }
    });
  }

  // ---- the conditions near a mark ----
  const mine = COMMON.filter((c) => c.limb === LIMB && meshes[c.id] && !TREATMENT.has(c.type) && !(c.also || []).some((e) => TREATMENT.has(e.type)) && c.id !== 'skin');
  const spots = new Map(); // key -> points of the condition on this page (computed once)
  const spotsOf = (c) => { if (!spots.has(c.key)) { const ps = [spotOn(c.id, c.at, c.from)]; for (const e of c.also || []) if (meshes[e.id]) ps.push(spotOn(e.id, e.at, e.from || c.from)); spots.set(c.key, ps); } return spots.get(c.key); };
  function nearFor(k) {
    const types = new Set(bitList(k.types, TYPES)), st = data.started;
    const nervy = ['Tingling, pins and needles', 'Numb', 'Burning', 'Shooting or spreading'].some((t) => types.has(t));
    const longs = st >= 4 || types.has('Stiff') || (types.has('Dull ache') && st !== 1 && st !== 2);
    const sudden = st === 1 || st === 2;
    const R = NEAR[LIMB] || 7;
    const scored = mine.map((c) => {
      const ps = spotsOf(c); let d = Infinity;
      for (const q of ps) for (const a of k.at) d = Math.min(d, q.distanceTo(a.p));
      let f = 1; const why = [];
      const nerveC = NERVE.has(c.type) || /nerve|tunnel|disc|herniat|sciatica|stenosis|radicul|pinched/i.test(c.label + ' ' + (c.aka || []).join(' '));
      if (nervy && nerveC) { f *= 0.5; why.push('tingling or numbness'); } else if (nerveC && !nervy) f *= 1.25;
      if (longs && LONG_STANDING.has(c.type)) { f *= 0.75; why.push('long-standing'); }
      if (sudden && SUDDEN.has(c.type)) { f *= 0.8; why.push('recent start'); }
      if (st >= 5 && SUDDEN.has(c.type)) f *= 1.3;
      return { c, d, score: d * f, why };
    }).filter((x) => x.d < R * 1.6).sort((a, b) => a.score - b.score);
    // one entry per structure and type of problem keeps the list varied (no three ACL pictures)
    const seen = new Set(), out = [];
    for (const x of scored) { const key = x.c.id + ':' + x.c.type; if (seen.has(key)) continue; seen.add(key); out.push(x); if (out.length >= 6) break; }
    return out;
  }

  // ---- the card in the Injury panel ----
  const card = document.createElement('div'); card.id = 'pain-from'; card.className = 'pain-from';
  $('#injury .steps').before(card);
  let sel = 0, open = true;
  const when = (k) => [bitList(k.types, TYPES).join(', '), bitList(k.when, WHEN).join(', ').toLowerCase()].filter(Boolean).join(' · ');
  function render() {
    const k = marks[sel];
    const near = open ? nearFor(k) : [];
    const meta = [data.date ? `Marked ${new Date(data.date + 'T12:00').toLocaleDateString()}` : '', data.started ? `started ${STARTED[data.started]}` : ''].filter(Boolean).join(', ');
    card.innerHTML = `<div class="pf-head"><b>Patient's pain map</b><span class="pf-btns"><button class="mini" data-act="vis" aria-pressed="${group.visible}">${group.visible ? 'Hide marks' : 'Show marks'}</button><button class="mini" data-act="open" aria-expanded="${open}">${open ? 'Less' : 'More'}</button></span></div>`
      + (open ? `${meta ? `<p class="pf-meta">${esc(meta)}.</p>` : ''}${data.message ? `<p class="pf-msg">“${esc(data.message)}”</p>` : ''}
      <div class="pf-marks" role="group" aria-label="Pain marks">${marks.map((x, i) => `<button data-mark="${i}" aria-pressed="${i === sel}"><span class="num" style="background:#${x.color.getHexString()}">${x.n}</span><span><b>${esc(x.where)}</b><small>${x.level}/10 ${LEVEL_WORD(x.level)}${when(x) ? ' · ' + esc(when(x)) : ''}${x.note ? ` · “${esc(x.note)}”` : ''}</small></span></button>`).join('')}</div>
      <h3>Near mark ${k.n}: conditions to explain</h3>
      ${near.length ? `<div class="chips pf-conds">${near.map((x) => `<button data-c="${x.c.key}" title="${x.why.length ? 'Fits: ' + esc(x.why.join(', ')) : 'Near the spot'}">${esc(x.c.label)}${x.why.length ? ' <i>•</i>' : ''}</button>`).join('')}</div>` : '<p class="pf-none">No common injury on this page is close to this spot. Choose the structure yourself below.</p>'}
      <p class="pf-note">Nearest first; <i>•</i> also fits how the patient describes the pain. A shortlist to explain from, not a diagnosis: you choose.</p>
      ${history.length > 1 ? '<button class="mini pf-back" data-act="back">Back to the pain map</button>' : ''}` : '');
  }
  function look(i) {
    const k = marks[i], a = k.anchor;
    const dir = new THREE.Vector3(a.n.x, Math.max(a.n.y, -0.2) + 0.1, a.n.z).normalize();
    flyTo(a.p.clone().addScaledVector(a.n, -2), dir, LIMB === 'hand' ? 30 : LIMB === 'head' ? 40 : 60, 800);
  }
  card.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mark) { sel = Number(b.dataset.mark); render(); look(sel); }
    else if (b.dataset.c) { applyCommon(COMMON.find((c) => c.key === b.dataset.c && c.limb === LIMB)); if (matchMedia('(max-width: 760px)').matches) { open = false; render(); } }
    else if (b.dataset.act === 'vis') { group.visible = !group.visible; render(); }
    else if (b.dataset.act === 'open') { open = !open; render(); }
    else if (b.dataset.act === 'back') history.back();
  });
  render();
  ctx.setMode('injury');
  setTimeout(() => look(0), 50);
  ctx.toast(`${marks.length === 1 ? 'The pain mark is' : `${marks.length} pain marks are`} shown on the model. Pick a condition to explain, or choose your own.`, 4200);
  return { update, marks, group, nearFor, select(i) { sel = i; render(); look(i); } };
}
