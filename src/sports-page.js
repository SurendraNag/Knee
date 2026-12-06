// Sports injuries page (sports.html, v0.61.0-preview): choose a sport, see its common injuries grouped by body part,
// each with how it happens in that sport, the usual time back and the tests before returning (from the recovery plan),
// a link that opens it in 3D, and the sport's prevention tips. ?sport=<id> opens one sport.
import './style.css';
import './home.css';
import './sports.css';
import { PAGES, COMMON, commonUrl, keepParams } from './catalog.js';
import { SPORTS, INFO, RTS_STEPS, BACK, sportOf } from './sports.js';
import { planFor } from './recovery.js';
import { APP_VERSION } from './version.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s) => document.querySelector(s);
const PATIENT = new URLSearchParams(location.search).get('patient') === '1';
$('#version').textContent = `v${APP_VERSION}`;
$('.sp-home').href = `./${keepParams()}`;

// the last stage of the injury's recovery plan: when, and what is needed before returning
function backTo(c) {
  const p = planFor({ key: c.key, limb: c.limb, type: c.type, kids: c.kids });
  const last = p?.stages[p.stages.length - 1], own = BACK[c.key];
  if (!last && !own) return null;
  return { when: own?.when || last.when, criteria: own?.criteria || last?.criteria || (last?.text ? [last.text] : []) };
}

function card(c, how) {
  const b = backTo(c);
  return `<article class="sp-card">
    <h4><a href="${commonUrl(c)}">${esc(c.label)}</a>${c.kids ? ' <span class="sp-kid">Child</span>' : ''}</h4>
    <p class="sp-how">${esc(how)}</p>
    ${b ? `<div class="sp-back"><b>Back to sport:</b> ${esc(b.when)}</div>
    ${b.criteria.length ? `<details><summary>Before returning</summary><ul>${b.criteria.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}` : ''}
    <a class="sp-open" href="${commonUrl(c)}">Show in 3D →</a>
  </article>`;
}
function infoCard(k) {
  const i = INFO[k];
  return `<article class="sp-card sp-info">
    <h4>${esc(i.label)} <span class="sp-kid">No 3D view</span></h4>
    <p class="sp-how">${esc(i.how)}</p>
    <div class="sp-back"><b>Back to sport:</b> ${esc(i.when)}</div>
    <details open><summary>Before returning</summary><ul>${i.criteria.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>
  </article>`;
}

function render(id) {
  const s = sportOf(id) || SPORTS[0];
  document.querySelectorAll('#sp-chips button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sport === s.id)));
  // group by body part page, in the order of PAGES
  const groups = PAGES.map((p) => ({ p, items: s.injuries.map(([k, how]) => [COMMON.find((c) => c.key === k), how]).filter(([c]) => c && c.limb === p.limb) })).filter((g) => g.items.length);
  $('#sp-body').innerHTML = `<header class="sp-head"><h2>${s.icon} ${esc(s.name)}</h2><p>${esc(s.blurb)}</p></header>
    ${groups.map((g) => `<h3 class="sp-area">${esc(g.p.name)}</h3><div class="sp-grid">${g.items.map(([c, how]) => card(c, how)).join('')}</div>`).join('')}
    ${(s.info || []).length ? `<h3 class="sp-area">Brain</h3><div class="sp-grid">${s.info.map(infoCard).join('')}</div>` : ''}
    <section class="sp-prevent"><h3>Lowering the risk</h3><ul>${s.prevent.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
  const u = new URL(location.href); u.searchParams.set('sport', s.id); history.replaceState(null, '', u);
}

$('#sp-chips').innerHTML = SPORTS.map((s) => `<button type="button" data-sport="${s.id}"><span aria-hidden="true">${s.icon}</span> ${esc(s.short)}</button>`).join('');
$('#sp-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-sport]'); if (b) { render(b.dataset.sport); $('#sp-body').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
$('#sp-rts').innerHTML = RTS_STEPS.map(([h, t]) => `<li><b>${esc(h)}.</b> ${esc(t)}</li>`).join('');
render(new URLSearchParams(location.search).get('sport'));
if (PATIENT) document.documentElement.classList.add('patient');
