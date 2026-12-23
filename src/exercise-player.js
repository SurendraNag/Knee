// Exercise player (v0.62.0-preview): plays a home exercise on the page's own 3D model, position by position, with the cue,
// a hold countdown and a repetition count. "Quick look" (for explaining in clinic) shortens the holds; "Follow along" keeps
// the real hold times so a patient can do it with the model. "See inside" shows bones, tendons and nerves instead of skin.
import { ANIMS, CAMS, GLOW, fullPose, restOf } from './exercise-anims.js';
import { EXERCISES } from './recovery.js';
import { INFO, safety } from './exercise-info.js';
import * as THREE from 'three';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lerpV = (a, b, t) => { const o = {}; for (const k of Object.keys(b)) o[k] = Array.isArray(b[k]) ? b[k].map((x, i) => a[k][i] + (x - a[k][i]) * t) : a[k] + (b[k] - a[k]) * t; return o; };
// easier / harder versions and when to stop (v0.63): the stop line always shows, the versions fold away
let varyOpen = false; // stays open from one position to the next
const vary = (id) => { const i = INFO[id]; if (!i) return '';
  // the condition picked on the Exercises page (or passed from a recovery plan) decides the "Stop if" line
  const sf = safety(id, new URLSearchParams(location.search).get('cond'));
  const st = /^Stop if /.test(sf.stop) ? `<b>Stop if:</b> ${esc(sf.stop.replace(/^Stop if /, ''))}` : `<b>Pain guide:</b> ${esc(sf.stop)}`;
  return `<p class="exp-stop">${st}</p>${sf.notes.map((n) => `<p class="exp-safe">${esc(n)}</p>`).join('')}<p class="exp-gen">${esc(sf.general)}</p>
    <details class="exp-vary"${varyOpen ? ' open' : ''}><summary>Easier or harder</summary><p><b>Easier:</b> ${esc(i.easier)}</p><p><b>Harder:</b> ${esc(i.harder)}</p></details>`; };
const QUICK_HOLD = 1.1; // seconds a position is held in "Quick look"

// deps: getPose() (pose.js api), flyTo(target, dir, dist), meshes, setView({ inside, targets } | null) shows the skin see-through
// (or the inside) with the worked structures always shown, beforeStart(), afterStop()
// Optional (the Body Explorer): anims, full(p, a) and rest(a) for its own poses, paint(work, glow, pulse) / unpaint(work) to
// colour the worked parts, aim(a) to point the camera, extra(id, a) for more HTML in the bar, onRecord() for a Record video button.
export function mountExercisePlayer({ getPose, flyTo, meshes, setView, beforeStart, afterStop, layout, anims = ANIMS, full = (p, a) => fullPose(p, a.page), rest = (a) => ({ ...restOf(a?.page) }), paint, unpaint, aim, extra, onRecord }) {
  const bar = document.createElement('section');
  bar.id = 'ex-player'; bar.className = 'ex-player'; bar.hidden = true; bar.setAttribute('aria-label', 'Exercise');
  document.body.appendChild(bar);
  let ex = null, id = null, step = 0, rep = 1, playing = false, follow = false, inside = false;
  // while a video is set up or recorded (exercise-video.js): { reps, loop, onFinish }
  let take = null;
  // glow on the worked structures: eased toward the current position's level, with a slow pulse while holding
  let glow = 0, glowTo = 0, glowRaf = 0;
  const _c = new THREE.Color();
  let lastT = 0;
  const base = new Map(); // mesh -> its own colour, to tint back from
  function paintGlow(now) {
    if (!ex) return;
    const dt = Math.min(0.1, lastT ? (now - lastT) / 1000 : 0); lastT = now;
    glow += (glowTo - glow) * (1 - Math.exp(-dt * 5));
    const pulse = holdEnd ? 0.8 + 0.2 * Math.sin(now / 240) : 1;
    if (paint) { paint(ex.work || [], glow, pulse); glowRaf = requestAnimationFrame(paintGlow); return; }
    const kf = Math.min(1, Math.max(0.12, (getPose().values.kf || 0) / 90));
    for (const w of ex.work || []) for (const k of w.ids) {
      const gw = w.by === 'kf' ? kf : glow, g = (0.3 + 0.7 * gw) * pulse;
      const m = meshes[k]; if (!m) continue;
      if (!base.has(m)) { base.set(m, { color: m.material.color.clone(), sheen: m.material.sheen ?? 0 }); if ('sheen' in m.material) m.material.sheen = 0; }
      _c.set(GLOW[w.col]);
      m.material.color.copy(base.get(m).color).lerp(_c, Math.min(1, 0.6 + 0.4 * gw));
      m.material.emissive.copy(_c).multiplyScalar(w.col === 'y' || w.col === 's' ? 0.9 * g : 0.7 * g);
    }
    glowRaf = requestAnimationFrame(paintGlow);
  }
  function clearGlow(a) {
    if (unpaint) { if (a) unpaint(a.work || []); lastT = 0; return; }
    for (const w of a?.work || []) for (const k of w.ids) { const m = meshes[k]; if (!m) continue; m.material.emissive.set(0x000000); if (base.has(m)) { const b = base.get(m); m.material.color.copy(b.color); if ('sheen' in m.material) m.material.sheen = b.sheen; } }
    base.clear(); lastT = 0;
  }
  let raf = 0, timer = 0, holdEnd = 0, tick = 0;

  function render() {
    const a = anims[id], e = EXERCISES[id], p = a.poses[step];
    bar.innerHTML = `<div class="exp-head"><b>${esc(e?.name || id)}</b><button class="close" data-x="close" aria-label="Stop the exercise">×</button></div>
      <div class="exp-cue" aria-live="polite"><span class="exp-n">${a.poses.length > 1 ? `${step + 1} of ${a.poses.length}` : ''}</span> ${esc(p.say)}</div>
      <div class="exp-meta"><span class="exp-rep">Repetition ${rep} of ${a.reps}</span><span class="exp-hold" id="exp-hold"></span></div>
      <div class="exp-dots" aria-hidden="true">${a.poses.map((_, i) => `<i class="${i === step ? 'on' : i < step ? 'done' : ''}"></i>`).join('')}</div>
      <div class="exp-row">
        <button data-x="prev" aria-label="Previous position">◀</button>
        <button data-x="play" class="primary exp-play" aria-label="${playing ? 'Pause' : 'Play'}">${playing ? '❚❚ Pause' : '▶ Play'}</button>
        <button data-x="next" aria-label="Next position">▶</button>
        <span class="seg exp-pace" role="group" aria-label="Speed"><button data-x="quick" aria-pressed="${!follow}">Quick look</button><button data-x="follow" aria-pressed="${follow}">Follow along</button></span>
        <button data-x="inside" aria-pressed="${inside}" title="Show the bones, tendons and nerves instead of the skin">See inside</button>
        ${onRecord ? '<button data-x="record" class="exp-rec" title="Set the angle, record the exercise and save the video"><i aria-hidden="true"></i>Record video</button>' : ''}
      </div>
      ${a.work ? `<div class="exp-work">${a.work.map((w) => `<span><i class="exp-sw ${w.col}"></i>${esc(w.label[0].toUpperCase() + w.label.slice(1))}</span>`).join('')}</div>` : ''}
      ${a.tip ? `<p class="note exp-tip">${esc(a.tip)}</p>` : ''}
      <p class="note exp-dose">${esc(e?.dose || '')}</p>${vary(id)}${extra ? extra(id, a) : ''}`;
    showHold();
    layout?.();
  }
  function showHold() {
    const el = bar.querySelector('#exp-hold'); if (!el) return;
    const p = anims[id].poses[step];
    if (!p.hold) { el.textContent = ''; return; }
    const left = holdEnd ? Math.max(0, Math.ceil((holdEnd - performance.now()) / 1000)) : null;
    el.textContent = follow ? `Hold ${left == null ? p.hold : left} s` : `Hold ${p.hold} s${p.hold > QUICK_HOLD ? ' (shortened here)' : ''}`;
  }
  function moveTo(target, ms, then) {
    cancelAnimationFrame(raf);
    const pose = getPose(), from = { ...rest(ex), ...pose.values }, t0 = performance.now();
    const f = (now) => {
      const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      pose.set(lerpV(from, target, e));
      if (t < 1) raf = requestAnimationFrame(f); else then?.();
    };
    raf = requestAnimationFrame(f);
  }
  // go to the current position, hold, then on to the next (when playing)
  function run() {
    clearTimeout(timer); clearInterval(tick); holdEnd = 0;
    const a = anims[id], p = a.poses[step];
    render();
    glowTo = p.g ?? 1;
    moveTo(full(p.p, ex), p.ms || 750, () => {
      if (!playing) return;
      const hold = follow ? p.hold : Math.min(p.hold, QUICK_HOLD);
      holdEnd = performance.now() + hold * 1000; showHold();
      if (follow && hold >= 2) tick = setInterval(showHold, 250);
      timer = setTimeout(() => { clearInterval(tick); holdEnd = 0; advance(); }, hold * 1000);
    });
  }
  function advance() {
    const a = anims[id];
    if (step < a.poses.length - 1) step++;
    else if (rep < (take?.reps || a.reps)) { rep++; step = 0; }
    else if (take?.loop) { rep = 1; step = 0; }
    else { playing = false; finish(); return; }
    run();
  }
  function finish() {
    render();
    glowTo = 0.15;
    moveTo(full(anims[id].end || anims[id].poses[0].p, ex), 900);
    const cue = bar.querySelector('.exp-cue'); if (cue) cue.innerHTML = '<b>Done.</b> Press Play to do it again.';
    const last = rep; step = 0; rep = 1;
    take?.onFinish?.(last);
  }
  function stopTimers() { clearTimeout(timer); clearInterval(tick); cancelAnimationFrame(raf); holdEnd = 0; }
  function setInside(on) {
    inside = on;
    setView({ inside, targets: (ex.work || []).flatMap((w) => w.ids) });
  }
  bar.addEventListener('toggle', (e) => { if (e.target.classList?.contains('exp-vary')) varyOpen = e.target.open; }, true);
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const x = b.dataset.x, a = anims[id];
    if (x === 'close') return stop();
    if (x === 'record') return onRecord?.();
    if (x === 'play') { playing = !playing; if (playing) run(); else { stopTimers(); render(); } return; }
    if (x === 'prev' || x === 'next') {
      playing = false; stopTimers();
      step = (step + (x === 'next' ? 1 : -1) + a.poses.length) % a.poses.length; run(); return;
    }
    if (x === 'quick' || x === 'follow') { follow = x === 'follow'; if (playing) run(); else render(); return; }
    if (x === 'inside') { setInside(!inside); render(); }
  });

  function start(exId, { autoplay = true } = {}) {
    const a = anims[exId]; if (!a) return false;
    beforeStart?.();
    clearGlow(ex); stopTimers();
    ex = a; id = exId; step = 0; rep = 1; playing = autoplay; glow = 0;
    cancelAnimationFrame(glowRaf); glowRaf = requestAnimationFrame(paintGlow);
    bar.hidden = false; document.body.classList.add('ex-playing');
    setInside(inside);
    if (aim) { aim(a); run(); return true; }
    // look at the hand where it will be (the forearm turns, so the hand moves), from a side given in the forearm's own frame
    // (x: thumb side, y: toward the fingers, z: palm), in the position named by camAt (else the last one)
    const c = CAMS[a.cam] || CAMS.palm, pose = getPose(), was = pose.values;
    pose.set(fullPose(a.poses[a.camAt ?? a.poses.length - 1].p, a.page));
    const t = new THREE.Vector3(); let n = 0;
    for (const k of a.page === 'leg' ? ['femur', 'tibia'] : ['capitate', 'metacarpal_3', 'middle_proximal']) { const m = meshes[k]; if (!m) continue; m.updateMatrixWorld(); if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); t.add(m.localToWorld(m.geometry.boundingSphere.center.clone())); n++; }
    const fore = meshes.radius; fore?.updateMatrixWorld();
    const dir = new THREE.Vector3(...c.dir); if (fore && !c.world) dir.transformDirection(fore.matrixWorld);
    pose.set(was);
    if (n) t.divideScalar(n); else t.set(...c.target);
    if (a.page !== 'leg') t.y -= 1; // a little of the forearm too
    flyTo(t, dir, c.dist, 900);
    run();
    return true;
  }
  function stop() {
    if (!ex) return;
    playing = false; stopTimers();
    bar.hidden = true; document.body.classList.remove('ex-playing');
    cancelAnimationFrame(glowRaf); clearGlow(ex);
    const was = ex;
    setView(null); ex = null; id = null;
    moveTo(rest(was), 700, () => getPose().reset());
    layout?.();
    afterStop?.();
  }
  // ---------- for the video recorder (exercise-video.js) ----------
  // play from the start: reps, real (real hold times, else shortened), loop (keep going, for setting the angle)
  let kept = null;
  function playTake({ reps, real, loop = false, onFinish }) {
    if (!ex) return;
    kept ||= { follow };
    stopTimers(); take = { reps, loop, onFinish }; follow = real; step = 0; rep = 1; playing = true;
    if (!loop) getPose().set({ ...rest(ex), ...full(ex.poses[0].p, ex) }); // a recording starts in the first position
    run();
  }
  function endTake() {
    if (!kept) return;
    stopTimers(); take = null; playing = false; follow = kept.follow; kept = null; step = 0; rep = 1;
    if (ex) run();
  }
  const seconds = ({ reps, real }) => reps * ex.poses.reduce((t, p) => t + (p.ms || 750) / 1000 + (real ? p.hold || 0 : Math.min(p.hold || 0, QUICK_HOLD)), 0);
  function status() {
    const p = ex.poses[step];
    return { say: p.say, step, steps: ex.poses.length, rep, hold: p.hold || 0, shortened: !follow && p.hold > QUICK_HOLD,
      left: holdEnd ? Math.max(0, Math.ceil((holdEnd - performance.now()) / 1000)) : null, work: ex.work || [], inside };
  }
  const info = () => ({ id, name: EXERCISES[id]?.name || id, dose: EXERCISES[id]?.dose || '', reps: ex.reps, safety: safety(id, new URLSearchParams(location.search).get('cond')) });
  return { start, stop, isOpen: () => !!ex, current: () => id, cues: () => ex.poses.map((p) => p.say), playTake, endTake, seconds, status, info };
}
