// Prevention page (prevent.html, v0.60.0-preview): how tissues adapt to load (an illustrative load-and-capacity simulator
// for muscle, tendon, bone and cartilage), five rules for every tissue, and one card per common injury with what happens in
// the body, what lowers the risk (with a headline number from a trial or review), home exercises from the recovery-plan
// library and links to the 3D views. Each topic opens from #<key> (?patient=1 for a patient link) and prints on its own.
// No three.js on this page.
import './style.css';
import './home.css';
import './prevent.css';
import { APP_VERSION } from './version.js';
import { COMMON, commonUrl, keepParams } from './catalog.js';
import { EXERCISES, exerciseHTML } from './recovery.js';
import { qrSvg } from './qr.js';
import { mountChat } from './chat.js';
import { TISSUES, PLANS, WEEKS, planLoads, simulate, zoneOf, ZONES, RULES, GROUPS, TOPICS, SOURCES_NOTE } from './prevent-topics.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#version').textContent = `v${APP_VERSION}`;
const QS = new URLSearchParams(location.search);
const PATIENT = QS.get('patient') === '1';
document.documentElement.classList.toggle('patient', PATIENT);

// ---------- simulator ----------
const sim = {
  tissue: TISSUES[QS.get('tissue')] ? QS.get('tissue') : 'tendon',
  plan: PLANS[QS.get('plan')] ? QS.get('plan') : 'jump',
  sleep: true, cmp: true, upto: WEEKS, week: null, timer: 0,
};
$('#tissues').innerHTML = Object.entries(TISSUES).map(([k, t]) => `<button data-tissue="${k}">${esc(t.name)}</button>`).join('');
$('#plans').innerHTML = Object.entries(PLANS).map(([k, p]) => `<button data-plan="${k}">${esc(p.name)}</button>`).join('');
const NS = 'http://www.w3.org/2000/svg';
const X0 = 44, X1 = 708, Y0 = 268, Y1 = 14, YMAX = 1.8;
const xw = (w) => X0 + (w + 0.5) * (X1 - X0) / WEEKS;
const yv = (v) => Y0 - Math.min(v, YMAX) / YMAX * (Y0 - Y1);
const bw = (X1 - X0) / WEEKS * 0.62;

function drawSim() {
  for (const b of document.querySelectorAll('[data-tissue]')) b.setAttribute('aria-pressed', b.dataset.tissue === sim.tissue);
  for (const b of document.querySelectorAll('[data-plan]')) b.setAttribute('aria-pressed', b.dataset.plan === sim.plan);
  $('#sleep').setAttribute('aria-pressed', !sim.sleep);
  $('#cmp').setAttribute('aria-pressed', sim.cmp);
  $('#cmp').hidden = sim.tissue === 'muscle';
  $('#k-mus').hidden = sim.tissue === 'muscle' || !sim.cmp;
  const L = planLoads(sim.plan), C = simulate(sim.tissue, L, { sleep: sim.sleep });
  const M = simulate('muscle', L, { sleep: sim.sleep });
  const n = sim.upto;
  let s = '';
  // grid and axes
  for (const v of [0.5, 1, 1.5]) s += `<line class="gr" x1="${X0}" x2="${X1}" y1="${yv(v)}" y2="${yv(v)}"/>`;
  s += `<text class="ax" x="${X0 - 6}" y="${yv(1) + 4}" text-anchor="end">usual</text>`;
  s += `<text class="ax" x="${X0 - 6}" y="${Y0}" text-anchor="end">0</text>`;
  for (let w = 0; w < WEEKS; w += 2) s += `<text class="ax" x="${xw(w)}" y="${Y0 + 18}" text-anchor="middle">${w + 1}</text>`;
  s += `<text class="ax" x="${X1}" y="${Y0 + 18}" text-anchor="end">week</text>`;
  // load bars, coloured by load / capacity
  for (let w = 0; w < n; w++) {
    const z = zoneOf(L[w] / C[w]);
    s += `<rect class="bar z-${z}${sim.week === w ? ' sel' : ''}" data-w="${w}" x="${xw(w) - bw / 2}" y="${yv(L[w])}" width="${bw}" height="${Y0 - yv(L[w])}" rx="3"><title>Week ${w + 1}: ${ZONES[z].name}</title></rect>`;
  }
  // capacity lines
  const path = (A) => A.slice(0, n).map((v, w) => `${w ? 'L' : 'M'}${xw(w).toFixed(1)},${yv(v).toFixed(1)}`).join(' ');
  if (sim.cmp && sim.tissue !== 'muscle') s += `<path class="cap-m" d="${path(M)}"/>`;
  s += `<path class="cap" d="${path(C)}"/>`;
  for (let w = 0; w < n; w++) s += `<circle class="cap-dot" cx="${xw(w)}" cy="${yv(C[w])}" r="3.2"/>`;
  // wide transparent hit areas so a finger can pick a week
  for (let w = 0; w < n; w++) s += `<rect class="hit" data-w="${w}" x="${xw(w) - (X1 - X0) / WEEKS / 2}" y="${Y1}" width="${(X1 - X0) / WEEKS}" height="${Y0 - Y1}"/>`;
  $('#chart').innerHTML = `<title id="chart-t">Weekly load and tissue capacity</title>${s}`;
  // words
  const t = TISSUES[sim.tissue], p = PLANS[sim.plan];
  const risky = L.map((l, w) => zoneOf(l / C[w])).filter((z) => z === 'high').length;
  const caution = L.map((l, w) => zoneOf(l / C[w])).filter((z) => z === 'warn').length;
  let wk = '';
  if (sim.week != null && sim.week < n) {
    const w = sim.week, z = zoneOf(L[w] / C[w]);
    wk = `<p class="pv-week z-${z}"><b>Week ${w + 1}: ${esc(ZONES[z].name)}.</b> Load ${Math.round(L[w] / C[w] * 100)}% of what the ${esc(t.name.toLowerCase())} can take. ${esc(ZONES[z].say)}</p>`;
  }
  const sum = risky ? `${risky} week${risky > 1 ? 's' : ''} at high risk` : caution ? `${caution} week${caution > 1 ? 's' : ''} in the caution zone, none at high risk` : 'No weeks at high risk';
  $('#sim-say').innerHTML = `${wk}<p><b>${esc(p.name)} · ${esc(t.name)}: ${sum}.</b> ${esc(p.say)}</p><p>${esc(t.say)}${sim.cmp && sim.tissue !== 'muscle' ? ' The dashed line shows muscle, which catches up much sooner.' : ''}${sim.sleep ? '' : ' With poor sleep and recovery the tissue gains strength more slowly and copes with less.'}</p>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tissue],[data-plan]');
  if (b) { stop(); if (b.dataset.tissue) sim.tissue = b.dataset.tissue; else sim.plan = b.dataset.plan; sim.week = null; sim.upto = WEEKS; drawSim(); }
});
$('#chart').addEventListener('click', (e) => { const r = e.target.closest('[data-w]'); if (r) { sim.week = +r.dataset.w; drawSim(); } });
$('#sleep').addEventListener('click', () => { sim.sleep = !sim.sleep; drawSim(); });
$('#cmp').addEventListener('click', () => { sim.cmp = !sim.cmp; drawSim(); });
function stop() { clearInterval(sim.timer); sim.timer = 0; $('#play').textContent = 'Play'; }
$('#play').addEventListener('click', () => {
  if (sim.timer) { stop(); return; }
  sim.upto = 1; sim.week = 0; drawSim(); $('#play').textContent = 'Stop';
  sim.timer = setInterval(() => { sim.upto++; sim.week = sim.upto - 1; drawSim(); if (sim.upto >= WEEKS) stop(); }, 550);
});
function setSim(tissue, plan) { stop(); sim.tissue = tissue; sim.plan = plan; sim.week = null; sim.upto = WEEKS; drawSim(); $('#sim').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
drawSim();

// ---------- rules ----------
$('#rules').innerHTML = RULES.map((r) => `<li><b>${esc(r.t)}</b><span>${esc(r.s)}</span></li>`).join('');
$('#src-note').textContent = SOURCES_NOTE;

// ---------- topics ----------
let group = 'all';
$('#groups').innerHTML = `<button data-group="all" aria-pressed="true">All</button>${Object.entries(GROUPS).map(([k, g]) => `<button data-group="${k}" aria-pressed="false">${esc(g)}</button>`).join('')}`;
$('#groups').addEventListener('click', (e) => {
  const b = e.target.closest('[data-group]'); if (!b) return;
  group = b.dataset.group;
  for (const x of document.querySelectorAll('[data-group]')) x.setAttribute('aria-pressed', x === b);
  for (const c of document.querySelectorAll('.pv-card')) c.hidden = group !== 'all' && !TOPICS.find((t) => t.key === c.dataset.key).groups.includes(group);
});
const seeLink = (s) => {
  if (typeof s === 'string') { const c = COMMON.find((x) => x.key === s); return c ? `<a class="chip" href="${commonUrl(c)}">${esc(c.label)}</a>` : ''; }
  return `<a class="chip" href="./${s.url}${keepParams(s.q || {})}">${esc(s.label)}</a>`;
};
// front view of a landing leg: knee over the toes, or falling inward (valgus)
function alignSVG(valgus) {
  const hip = [60, 22], ank = [60, 196], knee = valgus ? [36, 110] : [60, 110];
  return `<svg class="pv-align" viewBox="0 0 120 230" role="img" aria-label="${valgus ? 'Knee falling inward' : 'Knee over the toes'}">
    <line class="ref" x1="60" y1="10" x2="60" y2="210"/>
    <path class="limb" d="M${hip} L${knee} L${ank}"/>
    <circle class="jt" cx="${hip[0]}" cy="${hip[1]}" r="9"/><circle class="jt ${valgus ? 'bad' : 'good'}" cx="${knee[0]}" cy="${knee[1]}" r="10"/><circle class="jt" cx="${ank[0]}" cy="${ank[1]}" r="7"/>
    <path class="foot" d="M44 206 H80"/>
    <text class="lbl" x="4" y="14">inner side</text>
    ${valgus ? '<path class="arr" d="M62 110 H50"/><path class="arr" d="M50 110 l6 -5 M50 110 l6 5"/>' : ''}
  </svg>`;
}
function topicHTML(t) {
  const ex = t.ex.filter((id) => EXERCISES[id]);
  return `<article class="pv-card" data-key="${t.key}" id="${t.key}">
    <button class="pv-head" aria-expanded="false" aria-controls="b-${t.key}">
      <span class="pv-t">${esc(t.title)}</span><span class="pv-s">${esc(t.short)}</span>
      <span class="pv-num"><b>${esc(t.num.v)}</b> ${esc(t.num.t)}</span>
    </button>
    <div class="pv-body" id="b-${t.key}" hidden>
      <h3>Who is at risk</h3><p>${esc(t.who)}</p>
      <h3>What happens in the body</h3><p>${esc(t.body)}</p>
      ${t.align ? `<div class="pv-al"><figure>${alignSVG(false)}<figcaption class="good">Knee over the toes: hips and thigh muscles absorb the landing</figcaption></figure><figure>${alignSVG(true)}<figcaption class="bad">Knee falls inward: the ACL is twisted and stretched</figcaption></figure></div>` : ''}
      <h3>What lowers the risk</h3><ul class="pv-do">${t.do.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
      <p class="pv-ev"><b>${esc(t.num.v)}</b> ${esc(t.num.t)}. <span class="src">${esc(t.num.src)}</span></p>
      ${t.myth ? `<p class="pv-myth"><b>Good to know:</b> ${t.myth.map(esc).join(' ')}</p>` : ''}
      <div class="pv-links">
        ${t.see.map(seeLink).join('')}
        ${t.bone ? `<a class="chip" href="./body.html${keepParams({ bone: 70 })}">Thin bone in 3D (bone health meter)</a>` : ''}
        ${t.link ? `<a class="chip" href="./${t.link.url}${keepParams()}">${esc(t.link.label)}</a>` : ''}
        ${t.sim ? `<button class="chip sim" data-sim="${t.sim.tissue}:${t.sim.plan}">See it in the load chart</button>` : ''}
      </div>
      <details class="rx-exs pv-ex" open><summary>Exercises (${ex.length})</summary><ul>${ex.map((id) => exerciseHTML(id)).join('')}</ul></details>
      <p class="pv-small">Ask a physiotherapist to check your technique, and stop an exercise that causes sharp pain.</p>
      <div class="pv-act"><button data-print="${t.key}" class="primary">Print handout</button>${PATIENT ? '' : `<button data-share="${t.key}">Copy patient link</button>`}</div>
    </div>
  </article>`;
}
$('#topics').innerHTML = TOPICS.map(topicHTML).join('');
function openTopic(key, { scroll = false } = {}) {
  for (const c of document.querySelectorAll('.pv-card')) {
    const on = c.dataset.key === key && !c.classList.contains('open');
    c.classList.toggle('open', on); c.querySelector('.pv-head').setAttribute('aria-expanded', on); c.querySelector('.pv-body').hidden = !on;
  }
  const open = document.querySelector('.pv-card.open');
  history.replaceState(null, '', `${location.pathname}${location.search}${open ? `#${open.dataset.key}` : ''}`);
  if (open && scroll) open.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('#topics').addEventListener('click', async (e) => {
  const h = e.target.closest('.pv-head'); if (h) { openTopic(h.parentElement.dataset.key, { scroll: true }); return; }
  const s = e.target.closest('[data-sim]'); if (s) { const [ti, pl] = s.dataset.sim.split(':'); setSim(ti, pl); return; }
  const p = e.target.closest('[data-print]'); if (p) { printTopic(p.dataset.print); return; }
  const sh = e.target.closest('[data-share]'); if (sh) {
    const u = new URL(location.href); u.searchParams.set('patient', '1'); u.hash = sh.dataset.share;
    try { await navigator.clipboard.writeText(u.toString()); toast('Patient link copied'); } catch { prompt('Copy this link', u.toString()); }
  }
});
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200); }

// one topic as a printed page: what it is, what lowers the risk, the exercises with steps, a QR code back to the page
function printTopic(key) {
  const t = TOPICS.find((x) => x.key === key);
  const u = new URL(location.href); u.searchParams.set('patient', '1'); u.hash = key;
  $('#print').innerHTML = `<h1>Preventing ${esc(t.title.toLowerCase().replace(/^acl/, 'ACL'))}</h1>
    <p class="pr-who"><b>Who is at risk.</b> ${esc(t.who)}</p>
    <p><b>What happens in the body.</b> ${esc(t.body)}</p>
    <h2>What lowers the risk</h2><ul>${t.do.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
    <p class="pr-ev"><b>${esc(t.num.v)}</b> ${esc(t.num.t)} (${esc(t.num.src)}).</p>
    <h2>Exercises</h2><ul class="pr-ex">${t.ex.filter((id) => EXERCISES[id]).map((id, i) => exerciseHTML(id, i + 1)).join('')}</ul>
    <div class="pr-foot"><div class="pr-qr">${qrSvg(u.toString())}</div><p>Scan to open this page with the 3D explanations. Ask your clinician or physiotherapist before starting if you have pain, a recent injury or a health condition. Stop an exercise that causes sharp pain. Educational, not medical advice. Anatomy Explainer v${APP_VERSION}.</p></div>`;
  document.documentElement.classList.add('printing');
  const done = () => { document.documentElement.classList.remove('printing'); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  print();
  setTimeout(done, 1500);
}

const first = location.hash.slice(1);
if (TOPICS.find((t) => t.key === first)) openTopic(first, { scroll: true });
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (TOPICS.find((t) => t.key === k) && !document.querySelector(`.pv-card.open[data-key="${k}"]`)) openTopic(k, { scroll: true }); });

if (!PATIENT) mountChat({ suggestions: () => ['Why do tendons get injured when muscles feel ready?', 'How does a prevention warm-up lower ACL injuries?', 'What exercise is best for bone strength?'] });
