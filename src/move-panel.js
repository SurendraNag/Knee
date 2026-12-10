// The "Move" panel on the hand and head pages: sliders and quick positions that bend the model (see pose.js, pose-rigs.js).
import { HAND_RANGES, HEAD_RANGES, LEG_RANGES } from './pose-rigs.js';

const FINGER_NAMES = ['Index', 'Middle', 'Ring', 'Little'];
const pct = (v) => `${Math.round(v * 100)}%`;
const deg = (v) => `${Math.round(Math.abs(v))}°`;

const HAND = {
  title: 'Move the hand',
  presets: [
    ['Straight', { wf: 0, wd: 0, c: [0, 0, 0, 0], sp: 0, to: 0, tb: 0 }],
    ['Fist', { c: [1, 1, 1, 1], sp: 0, to: 0.55, tb: 0.75 }],
    ['Point', { c: [0, 1, 1, 1], sp: 0, to: 0.55, tb: 0.7 }],
    ['Pinch', { c: [0.42, 0.25, 0.2, 0.15], sp: 0, to: 0.85, tb: 0.35 }],
    ['Spread', { c: [0, 0, 0, 0], sp: 20, to: 0, tb: 0 }],
  ],
  play: { label: 'Open and close', a: { c: [0, 0, 0, 0], to: 0, tb: 0 }, b: { c: [1, 1, 1, 1], to: 0.55, tb: 0.75 } },
  rows: [
    { h: 'Wrist' },
    { k: 'wf', label: 'Bend', min: HAND_RANGES.wf[0], max: HAND_RANGES.wf[1], step: 1, ends: ['Back', 'Palm side'],
      out: (v) => (Math.abs(v) < 1 ? 'Straight' : v > 0 ? `${deg(v)} toward the palm (flexion)` : `${deg(v)} back (extension)`) },
    { k: 'wd', label: 'Tilt', min: HAND_RANGES.wd[0], max: HAND_RANGES.wd[1], step: 1, ends: ['Little finger', 'Thumb'],
      out: (v) => (Math.abs(v) < 1 ? 'Straight' : v > 0 ? `${deg(v)} toward the thumb (radial deviation)` : `${deg(v)} toward the little finger (ulnar deviation)`) },
    { h: 'Fingers', fingers: true },
    { k: 'c', label: 'Curl', min: 0, max: 1, step: 0.01, ends: ['Straight', 'Curled'], out: (v, sel) => `${pct(v)}${sel === -1 ? '' : ` (${FINGER_NAMES[sel].toLowerCase()})`}: knuckle ${deg(90 * v)}, middle joint ${deg(100 * v)}, end joint ${deg(80 * Math.max(0, v * 1.1 - 0.1))}` },
    { k: 'sp', label: 'Spread', min: 0, max: HAND_RANGES.sp[1], step: 1, ends: ['Together', 'Apart'], out: (v) => (v < 1 ? 'Together' : `Apart, about ${deg(v)} at the little finger`) },
    { h: 'Thumb' },
    { k: 'to', label: 'Across palm', min: 0, max: 1, step: 0.01, ends: ['Out', 'Across'], out: (v) => (v < 0.01 ? 'Beside the hand' : `${pct(v)} across the palm (opposition)`) },
    { k: 'tb', label: 'Bend', min: 0, max: 1, step: 0.01, ends: ['Straight', 'Bent'], out: (v) => (v < 0.01 ? 'Straight' : `Knuckle ${deg(55 * v)}, end joint ${deg(80 * v)}`) },
  ],
  note: 'Typical adult ranges, for illustration. The wrist bends at two rows of wrist bones; each finger at its three joints.',
};

const sh = (v, a) => Math.round(Math.abs(v) * a);
const HEAD = {
  title: 'Move the head',
  presets: [
    ['Straight', { nod: 0, turn: 0, tilt: 0, jaw: 0 }],
    ['Chin down', { nod: 45, turn: 0, tilt: 0 }],
    ['Look up', { nod: -55, turn: 0, tilt: 0 }],
    ['Turn left', { nod: 0, turn: 70, tilt: 0 }],
    ['Turn right', { nod: 0, turn: -70, tilt: 0 }],
    ['Open mouth', { jaw: 1 }],
  ],
  play: { label: 'Turn side to side', a: { turn: -60 }, b: { turn: 60 } },
  rows: [
    { h: 'Head and neck' },
    { k: 'nod', label: 'Nod', min: HEAD_RANGES.nod[0], max: HEAD_RANGES.nod[1], step: 1, ends: ['Look up', 'Chin down'],
      out: (v) => (Math.abs(v) < 1 ? 'Straight' : v > 0 ? `Chin down ${deg(v)} (flexion): about ${sh(v, 0.22)}° between skull and C1, ${sh(v, 0.12)}° at C1-C2` : `Looking up ${deg(v)} (extension): about ${sh(v, 0.25)}° between skull and C1, ${sh(v, 0.12)}° at C1-C2`) },
    { k: 'turn', label: 'Turn', min: HEAD_RANGES.turn[0], max: HEAD_RANGES.turn[1], step: 1, ends: ['Right', 'Left'],
      out: (v) => (Math.abs(v) < 1 ? 'Facing forward' : `Turned ${deg(v)} to the ${v > 0 ? 'left' : 'right'}: about ${sh(v, 0.5)}° of it at C1-C2 (the dens)`) },
    { k: 'tilt', label: 'Tilt', min: HEAD_RANGES.tilt[0], max: HEAD_RANGES.tilt[1], step: 1, ends: ['Left ear down', 'Right ear down'],
      out: (v) => (Math.abs(v) < 1 ? 'Level' : `${v > 0 ? 'Right' : 'Left'} ear toward the shoulder, ${deg(v)}`) },
    { h: 'Jaw' },
    { k: 'jaw', label: 'Open', min: 0, max: 1, step: 0.01, ends: ['Closed', 'Wide open'],
      out: (v) => (v < 0.01 ? 'Closed' : `${pct(v)} open, about ${Math.round(v * 48)} mm between the front teeth${v > 0.3 ? ': the jaw joints glide forward with their discs' : ': the jaw turns in its joints'}`) },
  ],
  note: 'Typical adult ranges, for illustration. Only the skull, C1 and C2 are in this model: the part of each movement that happens lower in the neck is drawn as a smooth bend of the neck.',
};

const LEG = {
  title: 'Move the leg',
  presets: [
    ['Standing', { hf: 0, ha: 0, hr: 0, kf: 0, af: 0, qs: 0, ox: 0, ly: 0 }],
    ['Half squat', { hf: 35, kf: 60, af: 25, qs: 0 }],
    ['Sitting', { hf: 90, kf: 90, af: 0 }],
    ['Kneecap up', { kf: 0, qs: 1 }],
  ],
  play: { label: 'Bend and straighten', a: { hf: 0, kf: 0, af: 0 }, b: { hf: 35, kf: 60, af: 25 } },
  rows: [
    { h: 'Hip' },
    { k: 'hf', label: 'Bend', min: LEG_RANGES.hf[0], max: LEG_RANGES.hf[1], step: 1, ends: ['Back', 'Forward'], out: (v) => (Math.abs(v) < 1 ? 'Straight' : v > 0 ? `${deg(v)} forward (flexion)` : `${deg(v)} back (extension)`) },
    { k: 'ha', label: 'Out', min: LEG_RANGES.ha[0], max: LEG_RANGES.ha[1], step: 1, ends: ['Across', 'Out'], out: (v) => (Math.abs(v) < 1 ? 'Straight' : v > 0 ? `${deg(v)} out to the side (abduction)` : `${deg(v)} across (adduction)`) },
    { k: 'hr', label: 'Turn', min: LEG_RANGES.hr[0], max: LEG_RANGES.hr[1], step: 1, ends: ['In', 'Out'], out: (v) => (Math.abs(v) < 1 ? 'Kneecap forward' : v > 0 ? `Turned out ${deg(v)} (external rotation)` : `Turned in ${deg(v)} (internal rotation)`) },
    { h: 'Knee' },
    { k: 'kf', label: 'Bend', min: LEG_RANGES.kf[0], max: LEG_RANGES.kf[1], step: 1, ends: ['Straight', 'Bent'], out: (v) => (v < 1 ? 'Straight' : `${deg(v)}: the kneecap rides down the end of the thigh bone`) },
    { k: 'qs', label: 'Thigh squeeze', min: 0, max: 1, step: 0.01, ends: ['Relaxed', 'Tight'], out: (v) => (v < 0.01 ? 'Relaxed' : `Kneecap pulled up about ${Math.round(v * 8)} mm`) },
    { h: 'Ankle' },
    { k: 'af', label: 'Bend', min: LEG_RANGES.af[0], max: LEG_RANGES.af[1], step: 1, ends: ['Pointed', 'Toes up'], out: (v) => (Math.abs(v) < 1 ? 'Neutral' : v > 0 ? `Toes up ${deg(v)} (dorsiflexion)` : `Pointed ${deg(v)} (plantarflexion)`) },
  ],
  note: 'Typical adult ranges, for illustration. The pelvis stays still; in standing exercises the foot moves instead of the body.',
};

export function mountMovePanel({ limb, getPose, onOpen, toast }) {
  const def = limb === 'hand' ? HAND : limb === 'head' ? HEAD : limb === 'leg' ? LEG : null;
  if (!def) return null;
  const $ = (s) => document.querySelector(s);
  const btn = document.createElement('button');
  btn.id = 'move'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'move-panel'); btn.textContent = 'Move';
  btn.title = limb === 'hand' ? 'Bend the wrist, fingers and thumb' : limb === 'leg' ? 'Bend the hip, knee and ankle' : 'Nod, turn and tilt the head, open the mouth';
  $('#display').before(btn);
  const panel = document.createElement('section');
  panel.id = 'move-panel'; panel.className = 'popover move-panel hidden'; panel.setAttribute('aria-label', def.title);
  let sel = -1; // -1 = all fingers
  panel.innerHTML = `<div class="pop-head"><b>${def.title}</b><button class="close" aria-label="Close">×</button></div>
    <div class="pop-row presets">${def.presets.map(([n], i) => `<button class="mini" data-preset="${i}">${n}</button>`).join('')}<button class="mini" data-play aria-pressed="false">${def.play.label}</button></div>
    ${def.rows.map((r) => (r.h ? `<div class="mv-h">${r.h}${r.fingers ? `<span class="mv-fingers" role="group" aria-label="Which finger"><button class="mini on" data-f="-1" aria-pressed="true">All</button>${FINGER_NAMES.map((n, i) => `<button class="mini" data-f="${i}" aria-pressed="false">${n}</button>`).join('')}</span>` : ''}</div>`
    : `<div class="mv-row"><label for="mv-${r.k}">${r.label}</label><input id="mv-${r.k}" data-k="${r.k}" type="range" min="${r.min}" max="${r.max}" step="${r.step}" /><div class="mv-ends"><span>${r.ends[0]}</span><span>${r.ends[1]}</span></div><div class="mv-out" id="mv-${r.k}-o"></div></div>`)).join('')}
    <p class="note">${def.note}</p>`;
  $('#display-panel').after(panel);
  const pose = () => getPose();
  function sync() {
    const v = pose().values;
    for (const r of def.rows) {
      if (!r.k) continue;
      const val = r.k === 'c' ? (sel === -1 ? v.c.reduce((a, b) => a + b, 0) / 4 : v.c[sel]) : v[r.k];
      const inp = panel.querySelector(`#mv-${r.k}`); if (document.activeElement !== inp) inp.value = String(val);
      panel.querySelector(`#mv-${r.k}-o`).textContent = r.out(val, sel);
    }
  }
  panel.addEventListener('input', (e) => {
    const k = e.target.dataset.k; if (!k) return;
    stopPlay();
    const x = Number(e.target.value);
    if (k === 'c') { const c = pose().values.c.slice(); if (sel === -1) c.fill(x); else c[sel] = x; pose().set({ c }); }
    else pose().set({ [k]: x });
    sync();
  });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('close')) return close();
    if (b.dataset.f !== undefined) { sel = Number(b.dataset.f); panel.querySelectorAll('[data-f]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); sync(); return; }
    if (b.dataset.preset !== undefined) { stopPlay(); animateTo(def.presets[Number(b.dataset.preset)][1]); return; }
    if (b.hasAttribute('data-play')) { if (playing) stopPlay(); else startPlay(); }
  });
  // smooth moves between positions
  let anim = 0, playing = false;
  const lerpV = (a, b, t) => { const o = {}; for (const k of Object.keys(b)) o[k] = Array.isArray(b[k]) ? b[k].map((x, i) => a[k][i] + (x - a[k][i]) * t) : a[k] + (b[k] - a[k]) * t; return o; };
  function animateTo(target, ms = 650, then) {
    cancelAnimationFrame(anim);
    const from = pose().values, t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      pose().set(lerpV(from, target, e)); sync();
      if (t < 1) anim = requestAnimationFrame(step); else if (then) then();
    };
    anim = requestAnimationFrame(step);
  }
  function startPlay() {
    playing = true; const pb = panel.querySelector('[data-play]'); pb.setAttribute('aria-pressed', 'true');
    let toB = true; const go = () => { if (!playing) return; animateTo(toB ? def.play.b : def.play.a, 1100, () => { toB = !toB; setTimeout(go, 250); }); };
    go();
  }
  function stopPlay() { if (!playing) return; playing = false; cancelAnimationFrame(anim); const pb = panel.querySelector('[data-play]'); pb.setAttribute('aria-pressed', 'false'); }
  function open() { onOpen?.(); panel.classList.remove('hidden'); btn.setAttribute('aria-expanded', 'true'); btn.classList.add('on'); sync(); }
  function close() { panel.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false'); btn.classList.toggle('on', pose().posed); }
  btn.addEventListener('click', (e) => { e.stopPropagation(); if (panel.classList.contains('hidden')) open(); else close(); });
  return { open, close, sync, isOpen: () => !panel.classList.contains('hidden'), stopPlay, describe() {
    const v = pose().values;
    return def.rows.filter((r) => r.k).map((r) => `${r.label}: ${r.out(r.k === 'c' ? v.c.reduce((a, b) => a + b, 0) / 4 : v[r.k], -1)}`).join('; ');
  } };
}
