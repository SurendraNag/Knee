// Record an exercise as a video and save it (v0.67.0-preview, Suri Dec 23: "record and download the exercise video, at any
// angle that I set"). "Record video" in the exercise player opens a viewfinder in the video's own shape: turn, move and zoom
// the body, pick the length, then record. The body can still be turned while recording. The picture on screen is exactly what
// is recorded (one canvas: background, 3D body, words). Everything happens in the browser; nothing is uploaded.
import * as THREE from 'three';
import { GLOW } from './exercise-anims.js';

const SHAPES = { tall: ['Tall', 1080, 1920], wide: ['Wide', 1920, 1080], square: ['Square', 1080, 1080] };
// MP4 (H.264) plays everywhere, so it comes first; Firefox can only make WebM. Plain 'video/mp4' last: some browsers then
// put a codec inside that iPhones cannot play.
const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.4D0028', 'video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
const END_CARD = 3.5; // seconds
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif';
const CREDIT = '3D body: BodyParts3D, © DBCLS, CC BY 4.0';
const CREDIT_F = `${CREDIT}; Human Reference Atlas; Visible Human Female (adapted)`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export function mountExerciseVideo({ canvas, camera, controls, views, recorder, setFrame, redraw, stopFlight, sex }) {
  const type = typeof MediaRecorder !== 'undefined' && HTMLCanvasElement.prototype.captureStream ? TYPES.find((t) => MediaRecorder.isTypeSupported(t)) : null;
  const touch = matchMedia('(pointer: coarse)').matches;
  const opt = { shape: innerWidth < innerHeight ? 'tall' : 'wide', reps: 1, real: true, words: true };
  let mode = null; // null | 'setup' | 'rec' | 'end' | 'saving' | 'done'
  let info = null, before = null, fitted = null, small = false, rec = null, result = null, t0 = 0, endAt = 0, lock = null, seen = [], note = '', head = 0, band = 0; // head, band: the share of the picture the title and the bottom words take

  const view = document.createElement('canvas'); view.className = 'exv-view'; view.hidden = true; view.setAttribute('aria-hidden', 'true');
  const film = document.createElement('video'); film.className = 'exv-film'; film.hidden = true; film.controls = true; film.playsInline = true; film.loop = true; film.muted = true;
  const bar = document.createElement('section'); bar.className = 'exv-bar'; bar.hidden = true; bar.setAttribute('aria-label', 'Record video');
  document.querySelector('#app').append(view, film, bar);
  const g = view.getContext('2d', { alpha: false });
  let back = null;

  // ---------- the picture's place on the screen ----------
  function size() { const [, w, h] = SHAPES[opt.shape], k = small ? 2 / 3 : 1; return { w: Math.round(w * k / 2) * 2, h: Math.round(h * k / 2) * 2 }; }
  function layout() {
    if (!mode) return;
    const { w, h } = size(), side = innerHeight < 520 && innerWidth > innerHeight, m = 10;
    bar.classList.toggle('side', side);
    const css = getComputedStyle(bar), top = m + (parseFloat(css.getPropertyValue('--sat')) || 0);
    const W = innerWidth - m * 2 - (side ? bar.offsetWidth + m : 0), H = innerHeight - top - m - (side ? 0 : bar.offsetHeight + m);
    const k = Math.min(W / w, H / h), cw = Math.floor(w * k), ch = Math.floor(h * k);
    for (const el of [canvas, view, film]) Object.assign(el.style, { left: `${m + (W - cw) / 2}px`, top: `${top + (H - ch) / 2}px`, width: `${cw}px`, height: `${ch}px`, right: 'auto', bottom: 'auto' });
  }
  function applySize() {
    const s = size(); view.width = s.w; view.height = s.h; back = null; wraps.clear(); setFrame(s); layout(); redraw(); draw();
  }
  addEventListener('resize', layout);

  // ---------- camera ----------
  // put the whole movement in the part of the picture the words leave free, seen from dir
  function fit(dir) {
    const pts = recorder.points(); if (!pts.length) return;
    const d = (dir ? new THREE.Vector3(...dir) : camera.position.clone().sub(controls.target)).normalize();
    draw(); // measures the words for this shape
    const y1 = opt.words && opt.shape !== 'wide' ? 1 - 2 * head - 0.05 : 0.9, y0 = opt.words ? -1 + 2 * band + 0.06 : -0.88, x = 0.84;
    const box = new THREE.Box3().setFromPoints(pts), t = box.getCenter(new THREE.Vector3()), v = new THREE.Vector3();
    let dist = 4; const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    for (let k = 0; k < 8; k++) {
      camera.position.copy(t).addScaledVector(d, dist); camera.lookAt(t); camera.updateMatrixWorld();
      let x0 = 9, x1 = -9, lo = 9, hi = -9;
      for (const p of pts) { v.copy(p).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
      t.addScaledVector(v.setFromMatrixColumn(camera.matrixWorld, 0), ((x0 + x1) / 2) * tan * camera.aspect * dist);
      t.addScaledVector(v.setFromMatrixColumn(camera.matrixWorld, 1), ((lo + hi) / 2 - (y0 + y1) / 2) * tan * dist);
      dist = Math.min(controls.maxDistance, dist * Math.max((x1 - x0) / (2 * x), (hi - lo) / (y1 - y0)));
    }
    controls.target.copy(t); camera.position.copy(t).addScaledVector(d, dist); controls.update();
    fitted = { t: t.clone(), dist };
  }
  const isFitted = () => fitted && controls.target.distanceTo(fitted.t) < 0.02 && Math.abs(camera.position.distanceTo(controls.target) / fitted.dist - 1) < 0.02;
  // came in zoomed close on a part: keep that part in the middle instead of going back to the whole body
  function keepZoom(cam) {
    const p = document.querySelector('#ex-player'), list = document.querySelector('#ex-list'), r = cam.panel;
    if (!p || !r) return;
    const phone = innerWidth < 760, l = !phone && list && !list.classList.contains('collapsed') ? 332 : 0;
    const cx = phone ? innerWidth / 2 : (l + r.left) / 2, cy = phone ? r.top / 2 : innerHeight / 2;
    const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.pos.distanceTo(cam.target), m = camera.matrixWorld;
    const by = new THREE.Vector3().addScaledVector(new THREE.Vector3().setFromMatrixColumn(m, 0), (cx / innerWidth * 2 - 1) * half * innerWidth / innerHeight)
      .addScaledVector(new THREE.Vector3().setFromMatrixColumn(m, 1), (1 - cy / innerHeight * 2) * half);
    controls.target.copy(cam.target).add(by); camera.position.copy(cam.pos).add(by); controls.update(); fitted = null;
  }

  // ---------- drawing one frame: background, body, words ----------
  const wraps = new Map();
  function wrap(text, font, width) {
    const key = font + width + text; if (wraps.has(key)) return wraps.get(key);
    g.font = font; const lines = ['']; for (const w of text.split(' ')) { const l = lines[lines.length - 1], n = l ? `${l} ${w}` : w; if (l && g.measureText(n).width > width) lines.push(w); else lines[lines.length - 1] = n; }
    wraps.set(key, lines); return lines;
  }
  function backdrop(w, h) {
    if (back) return back;
    back = document.createElement('canvas'); back.width = w; back.height = h; const x = back.getContext('2d');
    x.translate(w / 2, h * 0.35); x.scale(w * 0.75, h * 0.92);
    const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, '#6a7078'); gr.addColorStop(0.45, '#4a4f56'); gr.addColorStop(1, '#2b2e33');
    x.fillStyle = gr; x.fillRect(-2, -2, 4, 4); return back;
  }
  const colour = (c) => `#${new THREE.Color(GLOW[c]).getHexString()}`;
  function draw() {
    const w = view.width, h = view.height, u = Math.min(w, h) / 1080, pad = 48 * u;
    g.drawImage(backdrop(w, h), 0, 0); g.drawImage(canvas, 0, 0, w, h);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const credit = sex === 'female' ? CREDIT_F : CREDIT, fine = `400 ${20 * u}px ${FONT}`;
    const foot = (text) => { const ls = wrap(text, fine, w - pad * 2); g.font = fine; g.fillStyle = 'rgba(255,255,255,0.55)'; ls.forEach((l, i) => g.fillText(l, pad, h - 22 * u - (ls.length - 1 - i) * 26 * u)); return ls.length; };
    if (!opt.words) { foot(credit); return; }
    if (mode === 'end') return endCard(w, h, u, pad, () => foot(credit));
    const s = recorder.player.status(), W = w - pad * 2;
    // title
    const tf = `700 ${50 * u}px ${FONT}`; let y = pad + 44 * u;
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 10 * u;
    g.fillStyle = '#fff'; for (const l of wrap(info.name, tf, opt.shape === 'wide' ? W * 0.36 : W)) { g.font = tf; g.fillText(l, pad, y); y += 58 * u; }
    g.font = `500 ${32 * u}px ${FONT}`; g.fillStyle = '#d5dbe2'; g.fillText(`Repetition ${Math.min(s.rep, opt.reps)} of ${opt.reps}`, pad, y);
    head = (y + 10 * u) / h; g.shadowBlur = 0; g.shadowColor = 'transparent';
    // the instruction, the hold countdown and the colours, on a dark band at the bottom
    const cf = `600 ${40 * u}px ${FONT}`, kf = `400 ${27 * u}px ${FONT}`, cue = wrap(s.say, cf, W);
    const keys = []; { g.font = kf; let kx = 0, row = 0; for (const k of s.work) { const ls = wrap(cap(k.label), kf, W - 34 * u); g.font = kf; const kw = 34 * u + Math.max(...ls.map((l) => g.measureText(l).width)); if (kx && kx + kw > W) { kx = 0; row++; } keys.push([ls, k.col, kx, row]); row += ls.length - 1; kx += kw + 40 * u; } }
    const last = keys[keys.length - 1], rows = last ? last[3] + last[0].length : 0;
    // room for the longest instruction, so the band does not jump from one position to the next
    const most = Math.max(...info.cues.map((c) => wrap(c, cf, W).length)), H = 62 * u + most * 50 * u + 54 * u + rows * 40 * u + (22 + 26 * wrap(`For education. ${credit}`, fine, W).length) * u;
    band = H / h;
    g.fillStyle = 'rgba(12,15,20,0.72)'; g.fillRect(0, h - H, w, H);
    y = h - H + 62 * u; g.fillStyle = '#fff'; g.font = cf; for (const l of cue) { g.fillText(l, pad, y); y += 50 * u; }
    y = h - H + 62 * u + most * 50 * u + 4 * u; g.font = `500 ${30 * u}px ${FONT}`;
    let x = pad; if (s.steps > 1) { const t = `Step ${s.step + 1} of ${s.steps}`; g.fillStyle = '#b9c3ce'; g.fillText(t, x, y); x += g.measureText(t).width + 32 * u; }
    if (s.hold) { g.fillStyle = '#ffd166'; g.fillText(opt.real ? `Hold ${s.left ?? s.hold} s` : `Hold ${s.hold} s${s.shortened ? ' (shortened in this video)' : ''}`, x, y); }
    y += 52 * u; g.font = kf;
    for (const [ls, c, kx, row] of keys) { g.fillStyle = colour(c); g.beginPath(); g.arc(pad + kx + 12 * u, y + row * 40 * u - 9 * u, 11 * u, 0, 7); g.fill(); g.fillStyle = '#e3e8ee'; ls.forEach((l, i) => g.fillText(l, pad + kx + 34 * u, y + (row + i) * 40 * u)); }
    foot(`For education. ${credit}`);
  }
  function endCard(w, h, u, pad, foot) {
    g.fillStyle = 'rgba(12,15,20,0.78)'; g.fillRect(0, 0, w, h);
    const W = Math.min(w - pad * 2, 1300 * u), sf = info.safety;
    const parts = [[info.name, 700, 54, '#fff', 0], [info.dose, 500, 38, '#ffd166', 26], [sf.stop, 600, 36, '#ff9c94', 34], ...sf.notes.map((n) => [n, 400, 30, '#d5dbe2', 20]), [sf.general, 400, 30, '#d5dbe2', 20],
      ["For education only. Follow your own doctor's or physiotherapist's plan.", 400, 30, '#d5dbe2', 34]].filter((p) => p[0])
      .map(([text, weight, px, c, gap]) => { const font = `${weight} ${px * u}px ${FONT}`; return { font, px: px * u, c, gap: gap * u, lines: wrap(text, font, W) }; });
    let y = (h - parts.reduce((t, p) => t + p.gap + p.lines.length * p.px * 1.28, 0)) / 2; const x = (w - W) / 2;
    for (const p of parts) { y += p.gap; g.font = p.font; g.fillStyle = p.c; for (const l of p.lines) { y += p.px * 1.28; g.fillText(l, x, y - p.px * 0.28); } }
    foot();
  }

  // ---------- the bar ----------
  const seg = (label, key, list) => `<div class="exv-f"><span>${label}</span><div class="seg" role="group" aria-label="${label}">${list.map(([v, t]) => `<button data-o="${key}" data-v="${v}" aria-pressed="${String(opt[key]) === String(v)}">${t}</button>`).join('')}</div></div>`;
  const total = () => recorder.player.seconds(opt) + (opt.words ? END_CARD : 0.8);
  function render() {
    if (mode === 'setup') {
      const reps = [...new Set([1, Math.min(3, info.reps), info.reps])];
      bar.innerHTML = `<div class="exv-head"><b>Record video</b><span>${touch ? 'Drag to turn, pinch to zoom, two fingers to move' : 'Drag to turn, scroll to zoom, right-drag to move'}</span></div>
        <div class="exv-fs"><div class="exv-f"><span>Angle</span><div class="seg" role="group" aria-label="Angle"><button data-a="front">Front</button><button data-a="back">Back</button><button data-a="left">Left</button><button data-a="right">Right</button><button data-a="fit" title="Show the whole body from this angle">Fit body</button></div></div>
        ${seg('Shape', 'shape', Object.entries(SHAPES).map(([k, [t]]) => [k, t]))}
        ${seg('Repetitions', 'reps', reps.map((r) => [r, r === info.reps && r > 1 ? `All ${r}` : r]))}
        ${seg('Holds', 'real', [[true, 'Full time'], [false, 'Short']])}
        ${seg('Instructions', 'words', [[true, 'Show'], [false, 'Hide']])}</div>
        ${note ? `<p class="exv-note">${esc(note)}</p>` : ''}
        <div class="exv-go"><button data-x="cancel">Cancel</button><button data-x="start" class="primary exv-start"><i aria-hidden="true"></i>Start recording · ${clock(total())}</button></div>`;
    } else if (mode === 'rec' || mode === 'end') {
      bar.innerHTML = `<div class="exv-live"><i aria-hidden="true"></i><b id="exv-t">0:00</b><span id="exv-of">of ${clock(rec.total)}</span><span class="exv-tip">You can keep turning the body</span></div>
        <div class="exv-go"><button data-x="discard">Cancel</button><button data-x="stop" class="primary">Stop and keep</button></div>`;
    } else if (mode === 'saving') bar.innerHTML = '<div class="exv-head"><b>Preparing the video…</b></div>';
    else if (mode === 'done') {
      const mb = result.file.size / 1e6, web = !/mp4/.test(result.file.type), share = canShare();
      bar.innerHTML = `<div class="exv-head"><b>Your video is ready</b><span>${web ? 'WebM' : 'MP4'} · ${mb < 10 ? Math.max(0.1, mb).toFixed(1) : Math.round(mb)} MB</span></div>
        ${note ? `<p class="exv-note">${esc(note)}</p>` : ''}
        ${share ? '<p class="exv-note">To keep it in Photos, tap Save or send, then Save Video.</p>' : ''}
        ${web ? '<p class="exv-note">This browser makes WebM videos, which some phones cannot play. For MP4, record in Chrome, Edge or Safari.</p>' : ''}
        <div class="exv-go"><button data-x="close">Close</button><button data-x="again">Record again</button>${share ? '<button data-x="file">Download</button><button data-x="share" class="primary">Save or send</button>' : '<button data-x="file" class="primary">Download video</button>'}</div>`;
    }
    layout();
  }
  const canShare = () => { try { return touch && !!navigator.canShare?.({ files: [result.file] }); } catch { return false; } };

  // ---------- setting up, recording, saving ----------
  function open() {
    if (mode) return;
    if (!type) { alert('This browser cannot record video. Please use an up-to-date Chrome, Edge, Safari or Firefox.'); return; }
    const P = recorder.player, r = document.querySelector('#ex-player').getBoundingClientRect();
    info = { ...P.info(), cues: P.cues() }; opt.reps = [1, 3, info.reps].includes(opt.reps) && opt.reps <= info.reps ? opt.reps : 1;
    stopFlight(true); camera.updateMatrixWorld();
    before = { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov, panel: r };
    const near = before.pos.distanceTo(before.target) * Math.tan(THREE.MathUtils.degToRad(before.fov / 2)) < 0.72;
    mode = 'setup'; note = ''; small = false; seen = []; bar.hidden = view.hidden = false; document.body.classList.add('ex-video');
    render(); applySize();
    if (near) keepZoom(before); else fit();
    P.playTake({ reps: info.reps, real: false, loop: true });
    bar.querySelector('.exv-start')?.focus({ preventScroll: true });
  }
  function close() {
    if (!mode) return;
    if (rec) { rec.drop = true; stopRec(); }
    dropResult(); mode = null; bar.hidden = view.hidden = true; document.body.classList.remove('ex-video');
    for (const el of [canvas, view, film]) for (const k of ['left', 'top', 'width', 'height', 'right', 'bottom']) el.style[k] = '';
    setFrame(null); camera.position.copy(before.pos); controls.target.copy(before.target); controls.update();
    recorder.player.endTake();
    document.querySelector('#ex-player [data-x=record]')?.focus({ preventScroll: true });
  }
  function dropResult() { film.pause(); film.hidden = true; if (result) { film.removeAttribute('src'); film.load(); URL.revokeObjectURL(result.url); result = null; } }
  function setup() { dropResult(); mode = 'setup'; note = ''; render(); recorder.player.playTake({ reps: info.reps, real: false, loop: true }); }
  function begin() {
    const chunks = [], secs = total(), stream = view.captureStream(30);
    let mr;
    // about 6 Mbit/s at full size, less for the long ones so the file can still be sent
    try { mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.round((secs > 90 ? 3.5e6 : 6e6) * (small ? 0.55 : 1)) }); }
    catch { note = 'The recorder could not start. Please try again.'; render(); return; }
    const me = rec = { mr, total: secs, drop: false };
    mr.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    mr.onerror = () => { note = 'Recording stopped because of a problem in the browser.'; stopRec(); };
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop()); lock?.release?.().catch(() => {}); lock = null;
      if (rec === me) rec = null;
      if (me.drop || !mode) return;
      const mime = type.split(';')[0], blob = new Blob(chunks, { type: mime });
      if (!blob.size) { setup(); note = 'Nothing was recorded. Please try again.'; render(); return; }
      const file = new File([blob], `${info.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.${/mp4/.test(mime) ? 'mp4' : 'webm'}`, { type: mime });
      result = { file, url: URL.createObjectURL(blob) }; mode = 'done';
      film.src = result.url; film.hidden = false; film.play().catch(() => {}); render();
    };
    note = ''; mode = 'rec'; t0 = performance.now(); render();
    recorder.player.playTake({ reps: opt.reps, real: opt.real, onFinish: () => { if (mode !== 'rec') return; if (opt.words) mode = 'end'; endAt = performance.now() + (opt.words ? END_CARD : 0.8) * 1000; } });
    endAt = 0; // frame() starts the recorder with the first picture that has the body in it
    navigator.wakeLock?.request('screen').then((l) => { if (rec === me) lock = l; else l.release(); }).catch(() => {});
  }
  function stopRec() { endAt = 0; if (mode === 'rec' || mode === 'end') { mode = 'saving'; render(); } if (!rec) return; if (rec.mr.state !== 'inactive') rec.mr.stop(); else if (!rec.on) { rec.on = true; rec.mr.onstop(); } }
  // the browser stops drawing a page that is not in front, so a recording ends there
  document.addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'rec' || mode === 'end')) { note = 'Recording stopped early because you left the page.'; stopRec(); } });

  bar.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const { a, o, v, x } = b.dataset;
    if (a) { stopFlight(); fit(a === 'fit' ? null : views[a]); return; }
    if (o) {
      const was = isFitted(); opt[o] = o === 'reps' ? Number(v) : o === 'shape' ? v : v === 'true';
      render(); bar.querySelector(`[data-o="${o}"][data-v="${v}"]`)?.focus({ preventScroll: true });
      if (o === 'shape') { small = false; seen = []; applySize(); }
      if (was && (o === 'shape' || o === 'words')) fit();
      return;
    }
    if (x === 'cancel' || x === 'close') close();
    else if (x === 'start') begin();
    else if (x === 'stop') stopRec();
    else if (x === 'discard') { rec.drop = true; stopRec(); setup(); }
    else if (x === 'again') setup();
    else if (x === 'file') { const l = document.createElement('a'); l.href = result.url; l.download = result.file.name; document.body.append(l); l.click(); l.remove(); }
    else if (x === 'share') { try { await navigator.share({ files: [result.file] }); } catch (err) { if (err.name !== 'AbortError') { note = 'Sharing did not work here. Use Download instead.'; render(); } } }
  });
  addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !mode) return; if (mode === 'rec' || mode === 'end') bar.querySelector('[data-x=discard]')?.click(); else if (mode !== 'saving') close(); });

  // called by the page after each 3D frame
  function frame(now) {
    if (!mode || mode === 'done' || mode === 'saving') return;
    draw();
    if (rec?.mr.state === 'inactive' && !rec.on) { rec.on = true; t0 = now; rec.mr.start(); }
    if (mode === 'setup' && !small) { // a slow device records a smaller, smoother picture
      seen.push(now); const n = seen.length; if (n > 45 || (n > 8 && now - seen[0] > 2500)) { if ((now - seen[3]) / (n - 4) > 42) { small = true; applySize(); } seen = []; }
    }
    if (mode === 'rec' || mode === 'end') {
      const s = (now - t0) / 1000, el = bar.querySelector('#exv-t'), t = clock(Math.max(0, s)); if (el && el.textContent !== t) el.textContent = t;
      if (endAt && performance.now() >= endAt) stopRec();
    }
  }
  return { open, close, frame, isOpen: () => !!mode, _state: () => ({ mode, type, small, result, opt }) };
}
