// Patient X-ray overlay (v0.44): the clinician opens a patient's X-ray picture (a JPG/PNG file, a PACS screenshot or a phone
// photo of the film), lays it see-through over the 3D model, lines the two up (move, size, turn, mirror) and then traces the
// break they see on the X-ray with the fracture-line tool (v0.39), which builds the same break on the 3D bone.
//
// Privacy: the picture never leaves this browser tab. It is read with a local object URL, never uploaded, never written to
// storage, and never part of a share link, QR code, saved case or downloaded image (those use the 3D canvas only, and the
// picture is an HTML layer above it). Closing the overlay or leaving the page drops the picture and frees its memory.
// The app does not read or judge the X-ray: the clinician traces what they see. Illustrative only.
import * as THREE from 'three';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const XO_PRIVACY = 'The picture stays on this device. It is not uploaded or saved, and it is never put in share links, QR codes, saved cases or downloaded images. It is cleared when you close it or leave the page.';

// opts: { camera, getTrace(): Vector3[][] | null, getRadio(): bool, setRadio(on), onTrace(), toast(msg, ms), onChange() }
export function mountXrayOverlay(opts) {
  const { camera, getTrace, getRadio, setRadio, onTrace, toast, onChange = () => {} } = opts;
  const coarse = matchMedia('(pointer: coarse)').matches;

  const layer = document.createElement('div');
  layer.id = 'xo-layer'; layer.className = 'xo-layer'; layer.hidden = true;
  layer.innerHTML = '<img id="xo-img" alt="Patient X-ray (shown on this device only)" draggable="false"><svg id="xo-trace" aria-hidden="true"><g></g></svg>';
  const canvas = document.querySelector('#c');
  canvas.after(layer); // above the 3D picture, below the tags, labels and panels
  const img = layer.querySelector('img'), svg = layer.querySelector('svg'), sg = svg.querySelector('g');

  const panel = document.createElement('section');
  panel.id = 'xo-panel'; panel.className = 'xo-panel'; panel.hidden = true;
  panel.setAttribute('aria-label', 'Patient X-ray');
  panel.innerHTML = `
    <div class="xo-head"><b>Patient X-ray</b><span class="xo-lock" title="${esc(XO_PRIVACY)}">On this device only</span>
      <button id="xo-close" class="close" aria-label="Close and clear the X-ray">×</button></div>
    <div id="xo-start">
      <p>Lay your patient's X-ray over the model, line them up, then trace the break you see. The same break is built on the 3D bone to explain it.</p>
      <p class="xo-privacy">${esc(XO_PRIVACY)} Show it only with your patient's permission.</p>
      <div class="actions">
        <button id="xo-pick" class="primary">Choose X-ray picture</button>
        ${coarse ? '<button id="xo-cam">Take a photo of the film</button>' : ''}
      </div>
      <p class="xo-small">JPG or PNG: an exported image, a screenshot of the X-ray, or a photo of the film or screen. DICOM files are not supported yet.</p>
      <input id="xo-file" type="file" accept="image/*" hidden>
      <input id="xo-file-cam" type="file" accept="image/*" capture="environment" hidden>
    </div>
    <div id="xo-tools" hidden>
      <div class="xo-row"><label for="xo-op">See-through</label><input id="xo-op" type="range" min="0.1" max="1" step="0.01" value="0.55"></div>
      <div class="actions xo-main">
        <button id="xo-move" class="toggle" aria-pressed="false" title="Drag the picture to move it; pinch or scroll to size it; turn it with two fingers">Move picture</button>
        <button id="xo-hide" class="toggle" aria-pressed="false" title="Hide the picture for a moment">Hide</button>
        <button id="xo-trace-btn" class="primary" title="Trace the break you see on the X-ray onto the 3D bone">Trace the break</button>
      </div>
      <details id="xo-more">
        <summary>Line up the picture</summary>
        <div class="xo-row"><label for="xo-size">Size</label><input id="xo-size" type="range" min="-2.3" max="2.3" step="0.01" value="0"></div>
        <div class="xo-row"><label for="xo-turn">Turn</label><input id="xo-turn" type="range" min="-180" max="180" step="0.5" value="0"></div>
        <div class="xo-row"><label for="xo-con">Contrast</label><input id="xo-con" type="range" min="0.5" max="2.5" step="0.01" value="1"></div>
        <div class="actions">
          <button id="xo-mirror" class="toggle" aria-pressed="false" title="Flip left and right (match the side of the body)">Mirror</button>
          <button id="xo-invert" class="toggle" aria-pressed="false" title="Swap dark and light (for a negative or a photo of a light box)">Invert</button>
          <button id="xo-radio" class="toggle" aria-pressed="false" title="Show the model as an X-ray too, so the bones are easy to match">Model as X-ray</button>
          <button id="xo-fit">Fit</button>
          <button id="xo-change">Other picture</button>
        </div>
      </details>
      <p class="xo-small" id="xo-tip">Turn the model (drag beside the picture, or use Front / Inside / Outside) until the bones match the X-ray, then move and size the picture to sit on it.</p>
    </div>`;
  (document.querySelector('#app') || document.body).appendChild(panel);
  const $ = (s) => panel.querySelector(s);

  // picture placement on screen (CSS pixels, from the centre of the 3D view)
  const t = { x: 0, y: 0, s: 1, r: 0, mirror: false, invert: false, op: 0.55, con: 1 };
  let url = null, hidden = false, moving = false, radioBefore = null, fitBase = 1;

  function apply() {
    img.style.transform = `translate(-50%, -50%) translate(${t.x}px, ${t.y}px) rotate(${t.r}deg) scale(${t.s * (t.mirror ? -1 : 1)}, ${t.s})`;
    img.style.opacity = String(t.op);
    img.style.filter = `${t.invert ? 'invert(1) ' : ''}contrast(${t.con})`;
    $('#xo-size').value = String(Math.log(t.s / fitBase));
    $('#xo-turn').value = String(t.r);
    layer.classList.toggle('xo-hidden', hidden);
    layer.classList.toggle('moving', moving);
    for (const [id, on] of [['#xo-move', moving], ['#xo-hide', hidden], ['#xo-mirror', t.mirror], ['#xo-invert', t.invert], ['#xo-radio', getRadio()]]) $(id).setAttribute('aria-pressed', String(on));
  }
  function fit() {
    const r = canvas.getBoundingClientRect(), w = img.naturalWidth || 1, h = img.naturalHeight || 1;
    fitBase = Math.min((r.width * 0.8) / w, (r.height * 0.8) / h);
    Object.assign(t, { x: 0, y: 0, s: fitBase, r: 0 });
    apply();
  }

  const mark = () => { document.body.classList.toggle('xo-open', !panel.hidden); document.body.classList.toggle('xo-pic', !!url); };
  function open() {
    panel.hidden = false; mark();
    if (!url) { $('#xo-start').hidden = false; $('#xo-tools').hidden = true; }
    onChange();
  }
  function clear() {
    if (url) URL.revokeObjectURL(url);
    url = null; img.removeAttribute('src'); layer.hidden = true; sg.innerHTML = '';
    for (const id of ['#xo-file', '#xo-file-cam']) { const el = $(id); if (el) el.value = ''; }
    moving = false; hidden = false;
  }
  function close() {
    clear();
    panel.hidden = true;
    if (radioBefore != null) { if (getRadio() !== radioBefore) setRadio(radioBefore); radioBefore = null; }
    mark(); onChange();
  }
  function load(file) {
    if (!file) return;
    if (/\.(dcm|dicom)$/i.test(file.name) || file.type === 'application/dicom') { toast('DICOM files cannot be opened here yet. Export the X-ray as a JPG or PNG, or take a photo of the screen.', 5200); return; }
    clear();
    url = URL.createObjectURL(file);
    img.onload = () => {
      layer.hidden = false; $('#xo-start').hidden = true; $('#xo-tools').hidden = false;
      t.mirror = false; t.invert = false; t.con = 1; t.op = 0.55; $('#xo-op').value = '0.55'; $('#xo-con').value = '1';
      if (!getRadio()) { radioBefore = false; setRadio(true); }
      fit(); mark(); onChange();
      toast('X-ray opened on this device only. Turn the model to match it, then Trace the break.', 4200);
    };
    img.onerror = () => { clear(); toast('This picture could not be opened. Use a JPG or PNG (or take a photo of the X-ray).', 5200); };
    img.src = url;
  }

  $('#xo-pick').addEventListener('click', () => $('#xo-file').click());
  $('#xo-cam')?.addEventListener('click', () => $('#xo-file-cam').click());
  $('#xo-file').addEventListener('change', (e) => load(e.target.files[0]));
  $('#xo-file-cam').addEventListener('change', (e) => load(e.target.files[0]));
  $('#xo-change').addEventListener('click', () => $('#xo-file').click());
  $('#xo-close').addEventListener('click', close);
  $('#xo-op').addEventListener('input', (e) => { t.op = Number(e.target.value); if (hidden) hidden = false; apply(); });
  $('#xo-con').addEventListener('input', (e) => { t.con = Number(e.target.value); apply(); });
  $('#xo-size').addEventListener('input', (e) => { t.s = fitBase * Math.exp(Number(e.target.value)); apply(); });
  $('#xo-turn').addEventListener('input', (e) => { t.r = Number(e.target.value); apply(); });
  $('#xo-mirror').addEventListener('click', () => { t.mirror = !t.mirror; apply(); });
  $('#xo-invert').addEventListener('click', () => { t.invert = !t.invert; apply(); });
  $('#xo-radio').addEventListener('click', () => { setRadio(!getRadio()); radioBefore = null; apply(); });
  $('#xo-fit').addEventListener('click', fit);
  $('#xo-hide').addEventListener('click', () => { hidden = !hidden; apply(); });
  $('#xo-move').addEventListener('click', () => { moving = !moving; hidden = false; apply(); });
  $('#xo-trace-btn').addEventListener('click', () => { moving = false; hidden = false; apply(); onTrace(); });

  // move mode: drag to move, pinch or scroll to size, two-finger twist to turn
  const pts = new Map(); let g0 = null;
  const pair = () => { const [a, b] = [...pts.values()]; return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  const grab = () => { g0 = { t: { ...t }, p: pts.size >= 2 ? pair() : { cx: [...pts.values()][0].x, cy: [...pts.values()][0].y } }; };
  layer.addEventListener('pointerdown', (e) => { if (!moving) return; e.preventDefault(); try { layer.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); grab(); });
  layer.addEventListener('pointermove', (e) => {
    if (!moving || !pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = pts.size >= 2 ? pair() : { cx: e.clientX, cy: e.clientY };
    t.x = g0.t.x + p.cx - g0.p.cx; t.y = g0.t.y + p.cy - g0.p.cy;
    if (pts.size >= 2 && g0.p.d) { t.s = Math.max(fitBase * 0.1, Math.min(fitBase * 10, g0.t.s * (p.d / g0.p.d))); t.r = g0.t.r + ((p.a - g0.p.a) * 180) / Math.PI; t.r = ((t.r + 540) % 360) - 180; }
    apply();
  });
  const up = (e) => { if (!pts.delete(e.pointerId)) return; if (pts.size) grab(); };
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  layer.addEventListener('wheel', (e) => { if (!moving) return; e.preventDefault(); t.s = Math.max(fitBase * 0.1, Math.min(fitBase * 10, t.s * Math.exp(-e.deltaY * 0.0015))); apply(); }, { passive: false });

  // leaving the page always drops the picture (also when the browser keeps the page for "back")
  addEventListener('pagehide', () => clear());

  // the line being traced, drawn above the picture so it stays visible (the 3D crack itself is under the picture)
  const v = new THREE.Vector3();
  function frame() {
    if (layer.hidden) return;
    const tr = getTrace(), r = canvas.getBoundingClientRect();
    if (!tr || !tr.length) { if (sg.childElementCount) sg.innerHTML = ''; return; }
    sg.innerHTML = tr.filter((s) => s.length > 1).map((s, i) => {
      const d = s.map((p) => { v.copy(p).project(camera); return `${(((v.x + 1) / 2) * r.width + r.left).toFixed(1)},${(((1 - v.y) / 2) * r.height + r.top).toFixed(1)}`; }).join(' ');
      return `<polyline points="${d}" class="${i === tr.length - 1 && tr.live ? 'live' : ''}"/>`;
    }).join('');
  }

  return { open, close, frame, isOpen: () => !panel.hidden, hasPicture: () => !!url, panel };
}
