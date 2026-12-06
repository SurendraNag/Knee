// Embed kit builder (embed.html): pick what the explainer opens to, add branding, copy a snippet. The preview is the real
// <knee-explainer> web component from public/embed.js, so what the web team copies is exactly what they see.
import './embed-builder.css';
import { APP_VERSION } from './version.js';
import { PAGES, COMMON } from './catalog.js';

const $ = (s) => document.querySelector(s);
const BASE = new URL('./', location.href).href;
// snippets point at the live site, or at this copy when it is a released version on Cloudflare (each release has its own link)
const PUBLIC_BASE = /\.workers\.dev$/.test(location.hostname) ? BASE : 'https://knee.surendranag.workers.dev/';
const DEFAULT_ACCENT = '#3d8bff';
const SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals';
const EXTRA = [
  { limb: 'pain', name: 'Where it hurts (patient pain map)' },
  { limb: 'knee-move', name: 'Kneecap movement' },
  { limb: 'spine-move', name: 'Spine movement and discs' },
  { limb: 'back-move', name: 'Low back pain and sciatica' },
  { limb: 'jaw', name: 'Jaw joint (TMJ) and its problems' },
];
const PAGE_FILE = { leg: 'leg.html', shoulder: 'shoulder.html', hand: 'hand.html', spine: 'spine.html', head: 'head.html', body: 'body.html', pain: 'pain.html', 'knee-move': 'knee-move.html', 'spine-move': 'spine-move.html', 'back-move': 'back-move.html', jaw: 'jaw.html' };
const INJURY_PAGES = ['leg', 'shoulder', 'hand', 'spine', 'head'];
const SIDED = ['leg', 'shoulder', 'hand'];
const TX_LABEL = { plate: 'Plate and screws', rod: 'Rod inside the bone (nail)', screws: 'Screws', cast: 'Cast', brace: 'Brace or splint', graft: 'Graft (reconstruction)', replacement: 'Joint replacement',
  repair: 'Stitched repair', trim: 'Trimmed meniscus', injection: 'Injection', fusion: 'Spinal fusion', kyphoplasty: 'Cement (kyphoplasty)', wiring: 'Tension-band wiring', pins: 'Pins (K-wires)', fixator: 'External fixator', release: 'Release', discectomy: 'Discectomy' };

$('#version').textContent = `v${APP_VERSION}`;
const form = $('#opts');
$('#part').innerHTML = [...PAGES.map((p) => [p.limb, p.name]), ...EXTRA.map((p) => [p.limb, p.name])].map(([v, n]) => `<option value="${v}">${n}</option>`).join('');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function contrastWithWhite(hex) {
  const lin = (i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 1.05 / (0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5) + 0.05);
}

function fillInjuries() {
  const part = form.part.value, list = COMMON.filter((c) => c.limb === part);
  $('#injury').innerHTML = '<option value="">None (just the model)</option>' + list.map((c) => `<option value="${c.key}">${esc(c.label)}</option>`).join('');
  if (part === 'leg') $('#injury').value = 'acl-tear';
}
let available = null; // treatments the preview says fit the chosen injury
function fillTreatments() {
  const cur = form.treatment.value, names = available || Object.keys(TX_LABEL);
  form.treatment.innerHTML = '<option value="">None</option>' + names.map((n) => `<option value="${n}">${TX_LABEL[n] || n}</option>`).join('');
  form.treatment.value = names.includes(cur) ? cur : '';
}

function opts() {
  const f = new FormData(form), o = {};
  for (const [k, v] of f) if (v !== '') o[k] = String(v).trim();
  const part = o.part;
  if (!INJURY_PAGES.includes(part)) { delete o.injury; delete o.severity; delete o.treatment; delete o.show; }
  if (!o.injury) { delete o.severity; delete o.treatment; }
  if (!o.treatment) delete o.show;
  if (!SIDED.includes(part)) delete o.side;
  if (o.accent && (o.accent.toLowerCase() === DEFAULT_ACCENT || contrastWithWhite(o.accent) < 3)) delete o.accent;
  if (o.logo && !/^https:\/\//i.test(o.logo)) delete o.logo;
  return o;
}
const ATTR_ORDER = ['part', 'injury', 'severity', 'treatment', 'show', 'side', 'audience', 'brand', 'logo', 'accent', 'height'];
function linkFor(o, { embed = true } = {}) {
  const q = new URLSearchParams();
  if (embed) q.set('embed', '1');
  if (o.audience === 'patient') q.set('patient', '1');
  for (const k of ['injury', 'severity', 'treatment', 'show', 'side']) if (o[k]) q.set(k, o[k]);
  if (embed) for (const k of ['brand', 'logo', 'accent']) if (o[k]) q.set(k, o[k]);
  return `${PUBLIC_BASE}${PAGE_FILE[o.part]}?${q}`;
}
let tab = 'component';
function snippet(o) {
  if (tab === 'link') return linkFor(o, { embed: false });
  if (tab === 'iframe') return `<iframe src="${esc(linkFor(o))}"\n  title="Interactive 3D anatomy explainer (education only, not for diagnosis)"\n  width="100%" height="${o.height}" style="border:0;border-radius:12px;display:block"\n  allow="fullscreen; clipboard-write; web-share" loading="lazy"\n  referrerpolicy="strict-origin-when-cross-origin"\n  sandbox="${SANDBOX}"></iframe>`;
  const attrs = ATTR_ORDER.filter((k) => o[k]).map((k) => `${k}="${esc(o[k])}"`);
  return `<script src="${PUBLIC_BASE}embed.js" async></script>\n<knee-explainer\n  ${attrs.join('\n  ')}>\n</knee-explainer>`;
}
const HELP = {
  component: 'Paste both lines where the explainer should appear. It fills the width of its container. Works in WordPress (Custom HTML block), Squarespace (Code block), Wix (Embed code) and any plain HTML page.',
  iframe: 'Use this if your site does not allow scripts. It shows the same thing; only the optional messages to your page need a little code of your own.',
  link: 'A plain link, for an email, a QR code or a button. Your branding is not shown when the page is opened on its own (so nobody can dress up a link as your clinic).',
};
function renderCode() {
  const o = opts();
  $('#code').textContent = snippet(o);
  $('#tab-help').textContent = HELP[tab];
  document.querySelectorAll('[data-for]').forEach((el) => {
    const k = el.dataset.for, part = form.part.value;
    el.hidden = (['injury', 'severity', 'treatment', 'show'].includes(k) && !INJURY_PAGES.includes(part)) || (k === 'side' && !SIDED.includes(part))
      || (['severity', 'treatment'].includes(k) && !form.injury.value) || (k === 'show' && !form.treatment.value);
  });
  const a = form.accent.value; $('#accent-out').textContent = a;
  $('#accent-warn').hidden = contrastWithWhite(a) >= 3;
}

// ---------- the live preview ----------
let ex = null, loadedKey = '';
const status = (t) => { $('#status').textContent = t; };
function reloadKey(o) { return JSON.stringify([o.part, o.audience, o.brand, o.logo, o.accent]); }
function mount() {
  const o = opts(), key = reloadKey(o);
  if (ex && key === loadedKey) { ex.style.setProperty('--knee-height', `${o.height}px`); return liveShow(o); }
  loadedKey = key; available = null;
  $('#stage').innerHTML = '';
  ex = document.createElement('knee-explainer');
  for (const k of ATTR_ORDER) if (o[k]) ex.setAttribute(k, o[k]);
  $('#stage').appendChild(ex);
  status('Loading the 3D model…');
  ex.addEventListener('knee-ready', (e) => { status(describe(e.detail.state) || 'Ready.'); onState(e.detail.state); });
  ex.addEventListener('knee-change', (e) => { onState(e.detail.state); status(describe(e.detail.state)); });
  ex.addEventListener('knee-error', (e) => status(e.detail.message));
  for (const t of ['ready', 'change', 'select', 'state', 'error']) ex.addEventListener(`knee-${t}`, (e) => log(e.detail));
}
let showT = 0;
function liveShow(o) {
  clearTimeout(showT);
  showT = setTimeout(async () => {
    if (!ex) return;
    try {
      if (!o.injury) { await ex.reset(); if (o.side) await ex.show({ side: o.side }); return; }
      const st = await ex.show({ injury: o.injury, severity: o.severity || 50, treatment: o.treatment, show: o.show || 'after', side: o.side || 'right' });
      onState(st);
    } catch (err) { status(err.message); }
  }, 120);
}
function onState(st) {
  if (!st) return;
  available = form.injury.value && st.treatmentsAvailable ? st.treatmentsAvailable : null;
  fillTreatments(); renderCode();
}
function describe(st) {
  if (!st || !st.injuries) return '';
  if (!st.injuries.length) return 'Showing the model with no injury marked.';
  const j = st.injuries[st.injuries.length - 1];
  return `Showing: ${j.title}${j.severity ? `, ${j.severity}` : ''}${j.treatment ? `, ${st.show} ${j.treatment}` : ''}.`;
}
function log(d) {
  const li = document.createElement('li');
  const brief = { type: d.type, page: d.page, ...(d.name ? { name: d.name } : {}), ...(d.message ? { message: d.message } : {}), ...(d.state ? { injuries: (d.state.injuries || []).map((j) => j.injury || j.structure) } : {}) };
  li.textContent = JSON.stringify(brief);
  const ol = $('#log'); ol.prepend(li); while (ol.children.length > 12) ol.lastChild.remove();
}

// ---------- wiring ----------
form.addEventListener('change', (e) => {
  if (e.target.name === 'part') { fillInjuries(); available = null; fillTreatments(); }
  if (e.target.name === 'injury') { available = null; form.treatment.value = ''; fillTreatments(); }
  renderCode(); mount();
});
let typeT = 0;
form.addEventListener('input', (e) => { if (e.target.type === 'text' || e.target.type === 'url' || e.target.type === 'color') { renderCode(); clearTimeout(typeT); typeT = setTimeout(mount, 700); } });
form.addEventListener('submit', (e) => e.preventDefault());
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
  tab = b.dataset.tab;
  document.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  renderCode();
}));
$('#copy').addEventListener('click', async () => {
  const t = $('#code').textContent;
  try { await navigator.clipboard.writeText(t); $('#copied').textContent = 'Copied'; }
  catch { const r = document.createRange(); r.selectNodeContents($('#code')); getSelection().removeAllRanges(); getSelection().addRange(r); $('#copied').textContent = 'Selected: press Ctrl+C or Cmd+C'; }
  setTimeout(() => { $('#copied').textContent = ''; }, 2500);
});

fillInjuries(); fillTreatments(); renderCode();
const s = document.createElement('script'); s.src = `${BASE}embed.js`; s.onload = () => { mount(); window.__builderReady = true; }; document.head.appendChild(s);
