// Pain mode on the region pages (leg, shoulder, hand, spine, head): the patient (or the clinician with them) marks
// where it hurts on this page's skin: single spots, painted areas, or several of each, every mark with a 0 to 10 pain
// score, what it feels like and when it is worse. The marks are sent to the doctor inside a link to this same page
// (#pm=..., the format pain-link.js already uses for the whole-body pain map), which opens them with the nearby
// conditions to explain (pain-overlay.js). Nothing is stored on a server.
import * as THREE from 'three';
import './pain-mark.css';
import { TYPES, WHEN, STARTED, packFor, fromPage, FIT, PAGE_NAME } from './pain-link.js';
import { whereIs } from './pain-where.js';
import { levelColor } from './pain-overlay.js';
import { tapStart, isTap } from './touch.js';
import { qrSvg } from './qr.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LEVEL_WORD = (l) => (l === 0 ? 'no pain' : l <= 3 ? 'mild' : l <= 6 ? 'moderate' : l <= 8 ? 'severe' : 'very severe');
const css = (c) => '#' + c.getHexString();
const MAX_MARKS = 30, MAX_PTS = 240;
// the body segments (pain-where.js) each page shows, for place names
const SEGS_OF = { leg: ['trunk', 'thigh', 'shin', 'foot'], shoulder: ['trunk', 'neck', 'upperarm', 'forearm'], hand: ['forearm', 'hand'], spine: ['trunk', 'neck'], head: ['head', 'neck'] };
const SIDED = ['leg', 'shoulder', 'hand'];
// brush sizes (cm radius) scaled to the part: a hand is smaller than a thigh
const SCALE = { hand: 0.55, head: 0.75, shoulder: 0.9, spine: 1, leg: 1 };

export function mountPainMarking(ctx) {
  const { camera, canvas, controls, meshes, LIMB } = ctx;
  const skin = meshes.skin;
  if (!skin || !FIT[LIMB]) return null;
  const $ = (s) => document.querySelector(s);
  const K = SCALE[LIMB] || 1;
  const BRUSH = { small: 1.6 * K, medium: 2.8 * K, large: 4.6 * K }, SPOT_R = 2.6 * K;

  // ---------- the Pain button beside Explore and Injury, and its panel ----------
  const modeBtn = document.createElement('button'); modeBtn.dataset.mode = 'pain'; modeBtn.textContent = 'Pain';
  modeBtn.title = 'Mark where it hurts and send it to the doctor';
  $('[data-mode=injury]').after(modeBtn);
  const panel = document.createElement('section');
  panel.id = 'painmode'; panel.className = 'info hidden'; panel.setAttribute('aria-live', 'polite');
  panel.innerHTML = `
    <div class="eyebrow">Where does it hurt?</div>
    <div id="pm-tools">
      <p class="lead" id="pm-lead"></p>
      <div class="pm-seg" role="group" aria-label="Marking tool">
        <button data-pmtool="spot" class="on" aria-pressed="true">Spot</button>
        <button data-pmtool="area" aria-pressed="false">Area</button>
        <button data-pmtool="turn" aria-pressed="false">Turn only</button>
      </div>
      <div id="pm-brush" class="pm-brush" hidden><span>Brush</span>
        <div class="pm-seg small" role="group" aria-label="Brush size"><button data-pmbrush="small">Small</button><button data-pmbrush="medium" class="on">Medium</button><button data-pmbrush="large">Large</button></div>
      </div>
    </div>
    <div id="pm-editor" class="pm-editor" hidden>
      <div class="pm-ed-head"><span class="num" id="pm-ed-num">1</span><div><div class="eyebrow" id="pm-ed-kind">Spot</div><h2 id="pm-ed-where"></h2></div></div>
      <label class="pm-lvl-label" for="pm-level">How bad is it? <b id="pm-level-val">5</b> out of 10 <span id="pm-level-word" class="pm-lvl-word"></span></label>
      <input id="pm-level" class="pm-lvl" type="range" min="0" max="10" step="1" value="5" />
      <div class="pm-lvl-ends"><span>0 no pain</span><span>10 worst possible</span></div>
      <h3>What does it feel like?</h3><div id="pm-types" class="pm-chips"></div>
      <h3>When is it worse?</h3><div id="pm-when" class="pm-chips"></div>
      <label class="pm-note-label" for="pm-note">Anything else about this spot? (optional)</label>
      <input id="pm-note" type="text" maxlength="160" placeholder="e.g. hurts on stairs, started after a fall" />
      <div class="actions"><button id="pm-done" class="primary">Done</button><button id="pm-more" hidden>Paint more</button><button id="pm-del" class="danger">Remove</button></div>
    </div>
    <div id="pm-listwrap">
      <h3>Your marks</h3>
      <p id="pm-empty" class="pm-empty">No marks yet. You can add several spots and areas.</p>
      <ol id="pm-marks"></ol>
      <div class="actions" id="pm-list-actions" hidden><button id="pm-clear" class="danger">Clear all</button></div>
    </div>
    <div class="pm-send">
      <button id="pm-send" class="primary big" disabled>Send to my doctor</button>
      <p class="pm-whole">Pain in other places too? Use the <a href="pain.html" id="pm-whole">whole-body pain map</a>.</p>
    </div>`;
  $('#app').appendChild(panel);
  const tagLayer = document.createElement('div'); tagLayer.id = 'pm-tags'; tagLayer.hidden = true; tagLayer.setAttribute('aria-hidden', 'true');
  $('#app').appendChild(tagLayer);

  // ---------- the paint layer: a see-through copy of the skin that only shows where it is painted ----------
  const sg = skin.geometry, nv = sg.attributes.position.count;
  const paint = new Float32Array(nv * 4);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', sg.attributes.position);
  pg.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4));
  if (sg.index) pg.setIndex(sg.index);
  pg.boundingSphere = sg.boundingSphere; pg.boundingBox = sg.boundingBox;
  const pmat = new THREE.ShaderMaterial({
    vertexShader: 'attribute vec4 aPaint; varying vec4 vP; void main() { vP = aPaint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec4 vP; void main() { if (vP.a < 0.02) discard; gl_FragColor = vec4(vP.rgb, vP.a * 0.88); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
  });
  const layer = new THREE.Mesh(pg, pmat); layer.name = 'pain-paint'; layer.renderOrder = 4; layer.frustumCulled = false; layer.visible = false; layer.raycast = () => {};
  skin.add(layer);

  // skin vertices in world space, in a grid for quick lookups (the page is in cm)
  let VP = null, VN = null, grid = null; const C = 3;
  const keyOf = (x, y, z) => `${Math.floor(x / C)},${Math.floor(y / C)},${Math.floor(z / C)}`;
  function buildGrid() {
    skin.updateMatrixWorld();
    const P = sg.attributes.position, N = sg.attributes.normal, m = skin.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
    VP = new Float32Array(nv * 3); VN = new Float32Array(nv * 3); grid = new Map();
    for (let i = 0; i < nv; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); VP.set([v.x, v.y, v.z], i * 3);
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); VN.set([v.x, v.y, v.z], i * 3); }
      const k = keyOf(VP[i * 3], VP[i * 3 + 1], VP[i * 3 + 2]); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i);
    }
  }
  function near(p, r, fn) {
    const x0 = Math.floor((p.x - r) / C), x1 = Math.floor((p.x + r) / C), y0 = Math.floor((p.y - r) / C), y1 = Math.floor((p.y + r) / C), z0 = Math.floor((p.z - r) / C), z1 = Math.floor((p.z + r) / C);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const a = grid.get(`${x},${y},${z}`); if (a) for (const i of a) fn(i); }
  }

  // ---------- marks: { kind: 'spot'|'area', pts: [Vector3], nrm: [Vector3], r (cm), level, types: Set, when: Set, note } ----------
  let marks = [], editing = -1, tool = 'spot', brush = BRUSH.medium, active = false, stroke = null;
  const _p = new THREE.Vector3();
  function repaint() {
    paint.fill(0);
    if (!grid) buildGrid();
    marks.forEach((m, mi) => {
      const col = levelColor(m.level);
      const dim = editing >= 0 && mi !== editing ? 0.6 : 1, core = m.kind === 'spot' ? 0.5 : 0.6;
      m.pts.forEach((p, k) => {
        const n = m.nrm[k];
        near(p, m.r, (v) => {
          _p.set(VP[v * 3], VP[v * 3 + 1], VP[v * 3 + 2]);
          const d = _p.distanceTo(p); if (d > m.r) return;
          if (VN[v * 3] * n.x + VN[v * 3 + 1] * n.y + VN[v * 3 + 2] * n.z < 0.1) return; // not through to the far side
          let w = d < core * m.r ? 1 : 1 - (d - core * m.r) / ((1 - core) * m.r);
          w = w * w * (3 - 2 * w) * dim;
          if (w > paint[v * 4 + 3]) { paint[v * 4] = col.r; paint[v * 4 + 1] = col.g; paint[v * 4 + 2] = col.b; paint[v * 4 + 3] = w; }
        });
      });
    });
    pg.attributes.aPaint.needsUpdate = true;
  }
  function anchorOf(m) {
    if (m.kind === 'spot' || m.pts.length < 3) return 0;
    const c = new THREE.Vector3(); for (const p of m.pts) c.add(p); c.divideScalar(m.pts.length);
    let bi = 0, bd = Infinity; m.pts.forEach((p, i) => { const d = p.distanceToSquared(c); if (d < bd) { bd = d; bi = i; } }); return bi;
  }
  // a place name, from the whole-body pain map's names (the point is mapped back onto the body first)
  function markWhere(m) {
    const i = anchorOf(m), side = ctx.getSide(), page = LIMB;
    const b = new THREE.Vector3(...fromPage(page, m.pts[i].toArray(), side));
    const n = new THREE.Vector3(...fromPage(page, m.nrm[i].toArray(), side, true)).normalize();
    return whereIs(b, n, { only: SEGS_OF[LIMB], side: SIDED.includes(LIMB) ? side || 'right' : null, ends: true });
  }
  function describe(m) {
    const bits = [`${m.level}/10 (${LEVEL_WORD(m.level)})`];
    if (m.types.size) bits.push([...m.types].sort((a, b) => a - b).map((t) => TYPES[t].toLowerCase()).join(', '));
    if (m.when.size) bits.push('worse: ' + [...m.when].sort((a, b) => a - b).map((t) => WHEN[t].toLowerCase()).join(', '));
    return { where: m.where || (m.where = markWhere(m)), text: bits.join('; ') + (m.note ? `. "${m.note}"` : '') };
  }

  // ---------- tools, list, editor ----------
  const LEAD = {
    spot: 'Tap the skin where it hurts. Tap again somewhere else to add more spots. Use <b>Area</b> to paint a bigger patch.',
    area: 'Drag your finger over the skin to paint where it hurts. Drag the background to turn the model.',
    turn: 'Drag to turn, pinch or scroll to zoom. Choose Spot or Area to mark again.',
  };
  function setTool(t) {
    tool = t;
    panel.querySelectorAll('[data-pmtool]').forEach((b) => { const on = b.dataset.pmtool === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('#pm-brush').hidden = t !== 'area';
    $('#pm-lead').innerHTML = LEAD[t];
  }
  panel.querySelectorAll('[data-pmtool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.pmtool)));
  panel.querySelectorAll('[data-pmbrush]').forEach((b) => b.addEventListener('click', () => {
    brush = BRUSH[b.dataset.pmbrush]; panel.querySelectorAll('[data-pmbrush]').forEach((x) => x.classList.toggle('on', x === b));
  }));
  function chips(el, list, set) {
    el.innerHTML = list.map((t, i) => `<button type="button" data-i="${i}" aria-pressed="${set.has(i)}">${t}</button>`).join('');
    el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.i); if (set.has(i)) set.delete(i); else set.add(i); b.setAttribute('aria-pressed', String(set.has(i))); renderList();
    }));
  }
  function levelText(m) {
    $('#pm-level-val').textContent = String(m.level); $('#pm-level-word').textContent = LEVEL_WORD(m.level);
    const c = css(levelColor(m.level)); $('#pm-level').style.setProperty('--thumb', c); $('#pm-ed-num').style.background = c;
  }
  function openEditor(i) {
    editing = i; const m = marks[i];
    if (!m) { closeEditor(); return; }
    $('#pm-editor').hidden = false; $('#pm-tools').hidden = m.kind !== 'area'; panel.classList.add('editing');
    $('#pm-ed-num').textContent = String(i + 1);
    $('#pm-ed-kind').textContent = m.kind === 'area' ? 'Area' : 'Spot';
    $('#pm-ed-where').textContent = describe(m).where;
    $('#pm-level').value = String(m.level); levelText(m);
    chips($('#pm-types'), TYPES, m.types); chips($('#pm-when'), WHEN, m.when);
    $('#pm-note').value = m.note || '';
    $('#pm-more').hidden = m.kind !== 'area';
    repaint(); renderList();
    panel.scrollTop = 0; ctx.frame();
  }
  function closeEditor() {
    editing = -1; $('#pm-editor').hidden = true; $('#pm-tools').hidden = false; panel.classList.remove('editing'); setTool(tool);
    repaint(); renderList(); ctx.frame();
  }
  $('#pm-level').addEventListener('input', (e) => { const m = marks[editing]; if (!m) return; m.level = Number(e.target.value); levelText(m); repaint(); renderList(); });
  $('#pm-note').addEventListener('input', (e) => { const m = marks[editing]; if (m) m.note = e.target.value.slice(0, 160); });
  $('#pm-done').addEventListener('click', () => closeEditor());
  $('#pm-more').addEventListener('click', () => { setTool('area'); ctx.toast('Drag over the skin to add to this area'); });
  $('#pm-del').addEventListener('click', () => { if (editing < 0) return; record(); marks.splice(editing, 1); closeEditor(); });
  $('#pm-clear').addEventListener('click', (e) => {
    const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Clear all?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Clear all'; }, 2500); return; }
    delete b.dataset.sure; b.textContent = 'Clear all'; record(); marks = []; closeEditor(); ctx.toast('Cleared. Tap Undo to bring the marks back.');
  });
  function renderList() {
    const ol = $('#pm-marks');
    $('#pm-empty').hidden = marks.length > 0; $('#pm-list-actions').hidden = marks.length === 0;
    ol.innerHTML = marks.map((m, i) => { const d = describe(m);
      return `<li data-i="${i}" class="${i === editing ? 'sel' : ''}"><span class="num" style="background:${css(levelColor(m.level))}">${i + 1}</span>
        <button class="mk" data-act="go"><b>${esc(d.where)}${m.kind === 'area' ? ' (area)' : ''}</b><small>${esc(d.text)}</small></button>
        <button class="rm" data-act="rm" aria-label="Remove mark ${i + 1}">×</button></li>`; }).join('');
    ol.querySelectorAll('li').forEach((li) => {
      const i = Number(li.dataset.i);
      li.querySelector('[data-act=go]').addEventListener('click', () => { lookAt(i); openEditor(i); });
      li.querySelector('[data-act=rm]').addEventListener('click', () => { record(); marks.splice(i, 1); closeEditor(); });
    });
    tagLayer.innerHTML = marks.map((m, i) => `<div class="pmtag" style="background:${css(levelColor(m.level))}">${i + 1}</div>`).join('');
    $('#pm-send').disabled = !marks.length;
  }
  function lookAt(i) {
    const m = marks[i], a = anchorOf(m), p = m.pts[a], n = m.nrm[a];
    const dir = new THREE.Vector3(n.x, Math.max(n.y, -0.2) + 0.1, n.z).normalize();
    ctx.flyTo(p.clone(), dir, (LIMB === 'hand' ? 30 : LIMB === 'head' ? 40 : 55) * (m.kind === 'area' ? 1.15 : 1), 700);
  }

  // ---------- undo and redo (the arrows at the top left): each spot, stroke, removal and Clear all is one step ----------
  const undoStack = [], redoStack = [];
  const copyMarks = (ms) => ms.map((m) => ({ ...m, pts: m.pts.map((p) => p.clone()), nrm: m.nrm.map((n) => n.clone()), types: new Set(m.types), when: new Set(m.when) }));
  const snapState = () => ({ marks: copyMarks(marks), editing });
  function record() { undoStack.push(snapState()); if (undoStack.length > 200) undoStack.shift(); redoStack.length = 0; ctx.onHistory(); }
  function restore(st) { marks = copyMarks(st.marks); if (st.editing >= 0 && marks[st.editing]) openEditor(st.editing); else closeEditor(); ctx.onHistory(); }
  function undo() { if (stroke || !undoStack.length) return; redoStack.push(snapState()); restore(undoStack.pop()); }
  function redo() { if (stroke || !redoStack.length) return; undoStack.push(snapState()); restore(redoStack.pop()); }

  // ---------- tapping and painting on the skin ----------
  const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
  function hitAt(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const h = ray.intersectObject(skin, false)[0];
    if (!h || !h.face) return null;
    const n = h.face.normal.clone().transformDirection(skin.matrixWorld);
    if (n.dot(ray.ray.direction) > 0) n.negate(); // face the viewer
    return { p: h.point.clone(), n };
  }
  let down = null; const pointers = new Set();
  canvas.addEventListener('pointerdown', (e) => {
    if (!active) return;
    pointers.add(e.pointerId);
    if (pointers.size > 1) { if (stroke) endStroke(true); controls.enabled = true; down = null; return; }
    down = tapStart(e);
    if (tool !== 'area' || e.button > 0) return;
    const h = hitAt(e); if (!h) return;
    if (!(editing >= 0 && marks[editing]?.kind === 'area') && marks.length >= MAX_MARKS) { ctx.toast(`That is the most marks one map can hold (${MAX_MARKS}).`); return; }
    controls.enabled = false; // painting, not turning (this runs before OrbitControls: capture phase)
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
    record();
    const cont = editing >= 0 && marks[editing]?.kind === 'area';
    if (cont) stroke = { m: marks[editing], n0: marks[editing].pts.length };
    else { const m = { kind: 'area', pts: [], nrm: [], r: brush, level: 5, types: new Set(), when: new Set(), note: '' }; marks.push(m); stroke = { m, n0: 0 }; editing = marks.length - 1; }
    addPoint(h);
  }, { capture: true });
  canvas.addEventListener('pointermove', (e) => { if (!stroke) return; const h = hitAt(e); if (h) addPoint(h); });
  function snapToSkin(q) {
    const g = skin.geometry; if (!g.boundsTree) return null;
    const l = skin.worldToLocal(q.clone()), r = g.boundsTree.closestPointToPoint(l); if (!r) return null;
    const idx = g.index, f = r.faceIndex * 3, P = g.attributes.position;
    const a = new THREE.Vector3().fromBufferAttribute(P, idx ? idx.getX(f) : f), b = new THREE.Vector3().fromBufferAttribute(P, idx ? idx.getX(f + 1) : f + 1), c = new THREE.Vector3().fromBufferAttribute(P, idx ? idx.getX(f + 2) : f + 2);
    const n = new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()).transformDirection(skin.matrixWorld);
    return { p: skin.localToWorld(r.point.clone()), n };
  }
  function addPoint(h) {
    const m = stroke.m, last = m.pts.at(-1);
    if (last && last.distanceTo(h.p) < m.r * 0.4) return;
    if (m.pts.length >= MAX_PTS) { ctx.toast('This area is as big as it can get. Start a new area for more.'); return; }
    if (last && last.distanceTo(h.p) > m.r * 1.2) { // fill gaps when the finger moves fast
      const n0 = m.nrm.at(-1), steps = Math.min(20, Math.ceil(last.distanceTo(h.p) / (m.r * 0.5)));
      for (let s = 1; s < steps && m.pts.length < MAX_PTS - 1; s++) { const q = snapToSkin(last.clone().lerp(h.p, s / steps)); if (q) { if (q.n.dot(n0) < 0) q.n.negate(); m.pts.push(q.p); m.nrm.push(q.n); } }
    }
    m.pts.push(h.p); m.nrm.push(h.n);
    m.where = null;
    repaint(); if (m.pts.length === 1) renderList();
  }
  function endStroke(cancel) {
    const s = stroke; stroke = null; controls.enabled = true;
    if (!s) return;
    if (cancel && s.m.pts.length - s.n0 < 3) { restore(undoStack.pop()); return; } // a stray touch before a pinch
    s.m.where = null;
    openEditor(marks.indexOf(s.m));
  }
  canvas.addEventListener('pointerup', (e) => {
    if (!active) return;
    pointers.delete(e.pointerId);
    if (stroke) { endStroke(false); down = null; return; }
    if (!down || tool !== 'spot') { down = null; return; }
    const d = down; down = null;
    if (!isTap(d, e)) return;
    const h = hitAt(e); if (!h) { if (editing >= 0) closeEditor(); return; }
    // tapping an existing mark opens it rather than adding another
    const hitMark = marks.findIndex((m) => m.pts.some((q) => q.distanceTo(h.p) < Math.max(m.r * 0.7, 1.2 * K)));
    if (hitMark >= 0) { openEditor(hitMark); return; }
    if (marks.length >= MAX_MARKS) { ctx.toast(`That is the most marks one map can hold (${MAX_MARKS}).`); return; }
    record();
    marks.push({ kind: 'spot', pts: [h.p], nrm: [h.n], r: SPOT_R, level: 5, types: new Set(), when: new Set(), note: '' });
    openEditor(marks.length - 1);
  });
  canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); if (stroke) endStroke(true); down = null; });

  // ---------- number tags ----------
  const _t = new THREE.Vector3(), _cd = new THREE.Vector3();
  function update() {
    if (!active || !marks.length) return;
    const els = tagLayer.children, w = canvas.clientWidth, h = canvas.clientHeight;
    marks.forEach((m, i) => {
      const el = els[i]; if (!el) return; const a = anchorOf(m), p = m.pts[a], n = m.nrm[a];
      _cd.subVectors(camera.position, p).normalize();
      _t.copy(p).addScaledVector(n, 0.6).project(camera);
      const vis = _t.z < 1 && n.dot(_cd) > 0.05 && Math.abs(_t.x) < 1.1 && Math.abs(_t.y) < 1.1;
      el.style.display = vis ? '' : 'none';
      if (vis) { el.style.left = `${(_t.x * 0.5 + 0.5) * w}px`; el.style.top = `${(-_t.y * 0.5 + 0.5) * h}px`; }
    });
  }

  // ---------- send to the doctor: a link to this page with the marks inside it (#pm=) ----------
  let started = 0, message = '';
  const pageWord = () => { const s = ctx.getSide(); return (SIDED.includes(LIMB) ? `${s === 'left' ? 'Left' : 'Right'} ` : '') + PAGE_NAME[LIMB].toLowerCase(); };
  function summaryLines() {
    const lines = marks.map((m, i) => { const d = describe(m); return `${i + 1}. ${d.where}${m.kind === 'area' ? ' (area)' : ''}: ${d.text}`; });
    if (started) lines.push(`Started: ${STARTED[started]}.`);
    if (message) lines.push(`Message: ${message}`);
    return lines;
  }
  async function link() {
    const side = SIDED.includes(LIMB) ? ctx.getSide() : null;
    const code = await packFor(LIMB, side, { d: new Date().toISOString().slice(0, 10), st: started, g: message },
      marks.map((m, i) => ({ n: i + 1, kind: m.kind, level: m.level, types: [...m.types].reduce((a, t) => a | (1 << t), 0), when: [...m.when].reduce((a, t) => a | (1 << t), 0), where: describe(m).where, note: m.note, pts: m.pts.map((p) => p.toArray()), r: m.r })));
    const u = new URL(location.href); u.search = ''; u.hash = '';
    if (side === 'left') u.searchParams.set('side', 'left');
    return `${u.toString()}#pm=${code}`;
  }
  function openSend() {
    if (editing >= 0) closeEditor();
    ctx.openDialog('Before you send', `<div class="pm-about">
      <label for="pm-started">When did it start?</label>
      <select id="pm-started"><option value="0">Choose…</option>${STARTED.slice(1).map((s, i) => `<option value="${i + 1}"${started === i + 1 ? ' selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select>
      <label for="pm-msg">Message for your doctor (optional)</label>
      <textarea id="pm-msg" maxlength="600" rows="3" placeholder="e.g. what you were doing when it started, what helps">${esc(message)}</textarea>
      <p class="note">Please do not type your name, date of birth or other ID here. Your doctor will know it is from you by the message or email you send it in.</p></div>
      <div class="pm-row"><button id="pm-next" class="primary pm-big">Next: send it</button></div>`);
    $('#pm-started').addEventListener('change', (e) => { started = Number(e.target.value) || 0; });
    $('#pm-msg').addEventListener('input', (e) => { message = e.target.value.trim().slice(0, 600); });
    $('#pm-next').addEventListener('click', () => openWays());
  }
  async function openWays() {
    const url = await link();
    const head = `Where it hurts, ${pageWord()} (marked ${new Date().toLocaleDateString()}):`;
    const text = `${head}\n${summaryLines().join('\n')}\n\nOpen it in 3D: ${url}`;
    ctx.openDialog('Send to your doctor', `
      <p class="note">Send it the way you usually contact your doctor or clinic: text message, WhatsApp, email or the clinic's patient portal.
        The link opens your marks on this 3D model. Everything is inside the link; nothing is saved on our server.</p>
      ${navigator.share ? '<button id="pm-share" class="primary pm-big">Send…</button>' : ''}
      <div class="pm-send-grid">
        <a id="pm-mail" class="btnlink" href="mailto:?subject=${encodeURIComponent('Where it hurts')}&body=${encodeURIComponent(text)}">Email it</a>
        <button id="pm-copy">Copy link and text</button>
        <button id="pm-pic">Save picture</button>
      </div>
      <h3>What your doctor will get</h3>
      <pre class="pm-summary">${esc(summaryLines().join('\n'))}</pre>
      <div class="pm-row"><input type="text" id="pm-url" readonly value="${esc(url)}" aria-label="Link to your pain marks"><button id="pm-copy-url">Copy link</button></div>
      <div class="qr-wrap"><div class="qr">${qrSvg(url)}</div><p class="note">At the clinic, your doctor can scan this code from your screen to open your marks.</p></div>
      <p class="note">Anyone with the link can see your marks, so send it only to your doctor or clinic.</p>
      <button id="pm-back">Back</button>`);
    $('#pm-back').addEventListener('click', openSend);
    const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); ctx.toast(msg); } catch { $('#pm-url').select(); ctx.toast('Press Ctrl+C or Cmd+C to copy'); } };
    $('#pm-copy').addEventListener('click', () => copy(text, 'Copied. Paste it into a message to your doctor.'));
    $('#pm-copy-url').addEventListener('click', () => copy(url, 'Link copied'));
    $('#pm-url').addEventListener('focus', (e) => e.target.select());
    $('#pm-pic').addEventListener('click', savePicture);
    $('#pm-share')?.addEventListener('click', async () => {
      try { await navigator.share({ title: 'Where it hurts', text: text.replace(`\n\nOpen it in 3D: ${url}`, '\n\nOpen it in 3D:'), url }); }
      catch (e) { if (e && e.name !== 'AbortError') ctx.toast('Sharing did not work here. Use Copy or Email instead.', 4000); }
    });
  }
  $('#pm-send').addEventListener('click', openSend);
  // the whole-body map: carry nothing across (it has its own marks); just go there
  $('#pm-whole').addEventListener('click', (e) => { if (ctx.embedded) { e.preventDefault(); location.href = 'pain.html?embed=1'; } });

  // picture: the current view with the number tags, and the list beside it
  async function savePicture() {
    const prev = editing; editing = -1; repaint();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const src = canvas, k = Math.max(1, src.width / src.clientWidth);
    const listW = Math.round(480 * k), W = src.width + listW, H = Math.max(src.height, Math.round(560 * k));
    const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
    g.fillStyle = '#0b0f14'; g.fillRect(0, 0, W, H); g.drawImage(src, 0, 0);
    // tags
    marks.forEach((m, i) => {
      const a = anchorOf(m), p = m.pts[a], n = m.nrm[a];
      if (n.dot(_cd.subVectors(camera.position, p).normalize()) < 0.05) return;
      const v = p.clone().addScaledVector(n, 0.6).project(camera), x = (v.x * 0.5 + 0.5) * src.width, y = (-v.y * 0.5 + 0.5) * src.height;
      g.fillStyle = css(levelColor(m.level)); g.strokeStyle = '#fff'; g.lineWidth = 2 * k; g.beginPath(); g.arc(x, y, 11 * k, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = `700 ${12 * k}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x, y + 0.5 * k);
    });
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const wrap = (t, maxW) => { const o = []; let l = ''; for (const w of t.split(/\s+/)) { const s = l ? l + ' ' + w : w; if (g.measureText(s).width > maxW && l) { o.push(l); l = w; } else l = s; } if (l) o.push(l); return o; };
    const x0 = src.width + 22 * k, maxW = listW - 44 * k; let y = 40 * k;
    g.fillStyle = '#e9eef4'; g.font = `700 ${22 * k}px system-ui, sans-serif`; g.fillText('Where it hurts', x0, y); y += 22 * k;
    g.fillStyle = '#9aa7b6'; g.font = `${13 * k}px system-ui, sans-serif`; g.fillText(`${pageWord()} · marked ${new Date().toLocaleDateString()}`, x0, y); y += 28 * k;
    marks.forEach((m, i) => {
      const d = describe(m);
      g.fillStyle = css(levelColor(m.level)); g.beginPath(); g.arc(x0 + 10 * k, y - 5 * k, 10 * k, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = `700 ${11 * k}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(String(i + 1), x0 + 10 * k, y - 1 * k); g.textAlign = 'left';
      g.fillStyle = '#e9eef4'; g.font = `700 ${14 * k}px system-ui, sans-serif`;
      for (const ln of wrap(d.where + (m.kind === 'area' ? ' (area)' : ''), maxW - 30 * k)) { g.fillText(ln, x0 + 30 * k, y); y += 18 * k; }
      g.fillStyle = '#c9d2dc'; g.font = `${13 * k}px system-ui, sans-serif`;
      for (const ln of wrap(d.text, maxW - 30 * k)) { g.fillText(ln, x0 + 30 * k, y); y += 17 * k; }
      y += 10 * k;
    });
    if (started) { g.fillStyle = '#e9eef4'; g.fillText(`Started ${STARTED[started]}.`, x0, y); y += 18 * k; }
    if (message) { g.fillStyle = '#e9eef4'; for (const ln of wrap(message, maxW)) { g.fillText(ln, x0, y); y += 17 * k; } }
    g.fillStyle = '#ff8a8e'; g.font = `700 ${12 * k}px system-ui, sans-serif`; g.fillText('Marked by the patient. Not a diagnosis.', x0, H - 36 * k);
    g.fillStyle = '#9aa7b6'; g.font = `${10 * k}px system-ui, sans-serif`; g.fillText('Body: BodyParts3D, © DBCLS, CC BY 4.0 (modified).', x0, H - 18 * k);
    editing = prev; repaint();
    out.toBlob((blob) => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `where-it-hurts-${LIMB}-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      ctx.toast('Picture saved to your downloads');
    }, 'image/png');
  }

  // ---------- entering and leaving Pain mode ----------
  function enter() {
    active = true; panel.classList.remove('hidden'); tagLayer.hidden = false; layer.visible = true;
    buildGrid(); // the skin may have moved (spread, pose) since last time
    for (const m of marks) m.where = null;
    setTool(tool); repaint(); renderList();
  }
  function leave() {
    if (stroke) endStroke(true);
    active = false; panel.classList.add('hidden'); tagLayer.hidden = true; controls.enabled = true;
    layer.visible = marks.length > 0; // the marks stay on the skin while exploring
  }
  return {
    enter, leave, update, undo, redo, panel,
    get canUndo() { return undoStack.length > 0; }, get canRedo() { return redoStack.length > 0; },
    get marks() { return marks; }, get active() { return active; },
    // test hook: add a mark at page points
    addMark(kind, pts, level = 5, r) { record(); marks.push({ kind, pts: pts.map((p) => p.p.clone()), nrm: pts.map((p) => p.n.clone()), r: r || (kind === 'area' ? brush : SPOT_R), level, types: new Set(), when: new Set(), note: '' }); openEditor(marks.length - 1); },
    hitAt, link,
  };
}
