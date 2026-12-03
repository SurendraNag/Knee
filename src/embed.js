// Embed kit (v0.43): what a page does when it runs inside a hospital's or clinic's website (an iframe).
//  - branding: the site's name, logo and colour, read from the link (brand=, logo=, accent=). Shown only inside a frame,
//    so a link opened on its own can never be dressed up as a hospital's.
//  - messages to the host page (window.postMessage): 'ready', 'change', 'select', 'state'. They carry what is on screen
//    (part, injuries, severity, treatment) and never anything about the person looking at it.
//  - commands from the host page: { target: 'knee-explainer', type: 'show' | 'reset' | 'getState', ... }
// The full list of link options and messages is in EMBED.md and on embed.html.
import { APP_VERSION } from './version.js';

export const SOURCE = 'knee-explainer';
export const QS = new URLSearchParams(location.search);
export const FRAMED = (() => { try { return window.self !== window.top; } catch { return true; } })();
export const LANGS = ['en']; // languages the text is written in today; lang= is accepted so links made now keep working later

// The host page's origin, so messages go only to the site that framed us (falls back to '*': nothing personal is sent)
const HOST = (() => {
  try { if (location.ancestorOrigins && location.ancestorOrigins.length) return location.ancestorOrigins[0]; } catch { /* not supported */ }
  try { if (document.referrer) return new URL(document.referrer).origin; } catch { /* no referrer */ }
  return '*';
})();

let page = '';
export function post(type, data = {}) {
  if (!FRAMED) return;
  try { window.parent.postMessage({ source: SOURCE, version: APP_VERSION, page, type, ...data }, HOST); } catch { /* host gone */ }
}

// Commands from the host page. Only the window that framed us is listened to.
export function onCommand(fn) {
  if (!FRAMED) return;
  addEventListener('message', (e) => {
    if (e.source !== window.parent) return;
    if (HOST !== '*' && e.origin !== HOST) return;
    const d = e.data;
    if (!d || typeof d !== 'object' || d.target !== SOURCE || typeof d.type !== 'string') return;
    fn(d);
  });
}

// WCAG contrast of a colour against white text (buttons use white text on the accent colour)
function contrastWithWhite(hex) {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, (c) => c + c).slice(1) : hex.slice(1);
  const lin = (i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
  return 1.05 / (L + 0.05);
}

export function brandingFrom(qs = QS) {
  const out = {};
  const name = (qs.get('brand') || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (name) out.name = name;
  const logo = qs.get('logo') || '';
  try { const u = new URL(logo); if (u.protocol === 'https:') out.logo = u.toString(); } catch { /* not a full https link */ }
  let accent = (qs.get('accent') || '').trim();
  if (/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(accent)) accent = `#${accent}`;
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(accent)) {
    if (contrastWithWhite(accent) >= 3) out.accent = accent;
    else console.warn(`[embed] accent ${accent} is too light for white button text (WCAG contrast under 3:1), so the default blue is kept`);
  }
  return out;
}

function applyBranding() {
  if (!FRAMED) return null;
  const b = brandingFrom();
  if (b.accent) document.documentElement.style.setProperty('--accent', b.accent);
  if (!b.name && !b.logo) return b;
  const el = document.createElement('div');
  el.className = 'site-brand'; el.setAttribute('role', 'note');
  if (b.logo) { const img = new Image(); img.src = b.logo; img.alt = b.name || 'Clinic logo'; img.referrerPolicy = 'no-referrer'; img.decoding = 'async'; img.onerror = () => img.remove(); el.appendChild(img); }
  if (b.name) { const s = document.createElement('span'); s.textContent = b.name; el.appendChild(s); }
  el.title = b.name ? `Shown on ${b.name}'s website` : '';
  const bar = document.querySelector('.topbar .brand') || document.querySelector('header');
  if (bar) bar.prepend(el); else document.body.prepend(el);
  document.documentElement.classList.add('branded');
  return b;
}

// Call once when the page has loaded. getState() returns what is on screen, for 'ready' and 'getState'.
export function initEmbed({ name, getState = () => ({}), commands = {} } = {}) {
  page = name || location.pathname.split('/').pop().replace(/\.html$/, '') || 'home';
  const lang = (QS.get('lang') || '').toLowerCase();
  if (/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(lang) && LANGS.includes(lang.split('-')[0])) document.documentElement.lang = lang;
  if (!FRAMED) return;
  applyBranding();
  onCommand(async (d) => {
    try {
      if (d.type === 'getState') post('state', { state: getState(), id: d.id });
      else if (commands[d.type]) { await commands[d.type](d); post('state', { state: getState(), id: d.id }); }
      else post('error', { message: `"${d.type}" is not a command this page understands`, id: d.id });
    } catch (err) { post('error', { message: String(err && err.message || err), id: d.id }); }
  });
  post('ready', { state: getState(), languages: LANGS, commands: ['getState', ...Object.keys(commands)] });
}

// Many changes in a row (dragging a slider) send one 'change' message
let changeT = 0;
export function changed(getState) { if (!FRAMED) return; clearTimeout(changeT); changeT = setTimeout(() => post('change', { state: getState() }), 150); }
