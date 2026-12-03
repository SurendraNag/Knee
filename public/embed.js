/*! Anatomy Explainer embed kit (v0.43). One line on a web page:
 *    <script src="https://knee.surendranag.workers.dev/embed.js" async></script>
 *    <knee-explainer part="leg" injury="acl-tear" severity="moderate" treatment="graft" audience="patient"></knee-explainer>
 *  Every option is listed on https://knee.surendranag.workers.dev/embed.html and in EMBED.md.
 *  Nothing is stored and no cookies are set. The 3D page runs in a sandboxed frame; this script only builds that frame
 *  and passes messages between it and your page.
 */
(function () {
  'use strict';
  if (window.customElements && customElements.get('knee-explainer')) return;
  var me = document.currentScript;
  var BASE = (me && me.src) ? new URL('./', me.src).href : 'https://knee.surendranag.workers.dev/';
  var ORIGIN = new URL(BASE).origin;
  var SOURCE = 'knee-explainer';
  var PAGES = {
    leg: 'leg.html', knee: 'leg.html', hip: 'leg.html', ankle: 'leg.html', foot: 'leg.html',
    shoulder: 'shoulder.html', elbow: 'shoulder.html', arm: 'shoulder.html',
    hand: 'hand.html', wrist: 'hand.html',
    spine: 'spine.html', back: 'spine.html', neck: 'spine.html', pelvis: 'spine.html',
    head: 'head.html', skull: 'head.html', jaw: 'head.html',
    body: 'body.html', pain: 'pain.html',
    'knee-move': 'knee-move.html', 'spine-move': 'spine-move.html', 'back-move': 'back-move.html',
  };
  // attributes passed straight into the link
  var PASS = ['injury', 'severity', 'treatment', 'show', 'side', 'view', 'style', 'brand', 'logo', 'accent', 'lang', 'sex', 'find', 'region', 'sys', 'bone'];
  var SANDBOX = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals';

  function linkFor(el) {
    var page = PAGES[(el.getAttribute('part') || 'leg').toLowerCase()] || 'leg.html';
    var q = new URLSearchParams();
    q.set('embed', '1');
    if ((el.getAttribute('audience') || '').toLowerCase() === 'patient') q.set('patient', '1');
    PASS.forEach(function (k) { var v = el.getAttribute(k); if (v != null && v !== '') q.set(k, v); });
    return BASE + page + '?' + q.toString();
  }

  var Base = window.HTMLElement || function () {};
  class KneeExplainer extends Base {
    static get observedAttributes() { return ['part', 'audience', 'height', 'label'].concat(PASS); }
    constructor() {
      super();
      this._pending = {}; this._n = 0;
      var root = this.attachShadow({ mode: 'open' });
      var style = document.createElement('style');
      style.textContent = ':host{display:block;position:relative;width:100%;height:var(--knee-height,600px);max-height:100vh;border-radius:var(--knee-radius,12px);overflow:hidden;background:#0b0f14}'
        + 'iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}';
      root.appendChild(style);
    }
    connectedCallback() { this._render(); }
    attributeChangedCallback(name) {
      if (!this._frame) return;
      if (name === 'height') { this._size(); return; }
      if (this._timer) clearTimeout(this._timer);
      var self = this; this._timer = setTimeout(function () { self._render(true); }, 30);
    }
    _size() {
      var h = this.getAttribute('height');
      if (h) this.style.setProperty('--knee-height', /^\d+$/.test(h) ? h + 'px' : h);
    }
    _render(again) {
      this._size();
      var src = linkFor(this);
      if (again && this._frame && this._frame.src === src) return;
      if (!this._frame) {
        var f = document.createElement('iframe');
        f.title = this.getAttribute('label') || 'Interactive 3D anatomy explainer (education only, not for diagnosis)';
        f.setAttribute('allow', 'fullscreen; clipboard-write; web-share');
        f.setAttribute('loading', 'lazy');
        f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        f.setAttribute('sandbox', SANDBOX);
        this.shadowRoot.appendChild(f);
        this._frame = f;
      }
      this.ready = false;
      this._frame.src = src;
    }
    _send(msg) {
      var self = this;
      return new Promise(function (resolve, reject) {
        if (!self._frame || !self._frame.contentWindow) { reject(new Error('The explainer is not on the page yet')); return; }
        var id = 'k' + (++self._n);
        self._pending[id] = { resolve: resolve, reject: reject };
        msg.target = SOURCE; msg.id = id;
        var go = function () { self._frame.contentWindow.postMessage(msg, ORIGIN); };
        if (self.ready) go(); else self.addEventListener('knee-ready', go, { once: true });
        setTimeout(function () { if (self._pending[id]) { delete self._pending[id]; reject(new Error('No answer from the explainer')); } }, 20000);
      });
    }
    /** Show an injury without reloading: { injury, severity, treatment, show, side, view, style, keep } */
    show(options) { var m = {}; for (var k in options || {}) m[k] = options[k]; m.type = 'show'; return this._send(m); }
    /** Clear all injuries and go back to the starting view */
    reset() { return this._send({ type: 'reset' }); }
    /** What is on screen now: part, side, injuries (with severity and treatment), before/after */
    getState() { return this._send({ type: 'getState' }); }
    _receive(d) {
      if (d.type === 'ready') this.ready = true;
      if (d.id && this._pending[d.id]) {
        var p = this._pending[d.id]; delete this._pending[d.id];
        if (d.type === 'error') p.reject(new Error(d.message)); else p.resolve(d.state);
      }
      this.state = d.state || this.state;
      this.dispatchEvent(new CustomEvent('knee-' + d.type, { detail: d, bubbles: true, composed: true }));
    }
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== ORIGIN) return;
    var d = e.data;
    if (!d || d.source !== SOURCE) return;
    var all = document.querySelectorAll('knee-explainer');
    for (var i = 0; i < all.length; i++) if (all[i]._frame && all[i]._frame.contentWindow === e.source) { all[i]._receive(d); return; }
  });

  if (window.customElements) customElements.define('knee-explainer', KneeExplainer);
})();
