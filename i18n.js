/* Servify — English / Bahasa Melayu switch.
 * English stays in the HTML. When Bahasa Melayu is chosen, every visible piece of text,
 * placeholder, tooltip and aria-label whose English wording is in the dictionary
 * (i18n-ms.js) is swapped for its Malay version — including text that appears later
 * (pop-ups, messages, things loaded from the database). Listing titles, names, reviews
 * and anything else people type themselves are never in the dictionary, so they stay as written.
 *   • Toggle button:  any element with class "lang-toggle" or attribute data-lang-switch
 *   • Settings choice: <div data-lang-switch="choice"></div>
 *   • Opt an element out: data-no-i18n
 */
(function () {
  'use strict';
  var DICT = Object.create(null);   // english -> malay
  var PATTERNS = [];                // [{ re, ms }]  ms may use $1, $2 …
  var ready = false;

  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  window.SERVIFY_MS = function (obj, patterns) {
    for (var k in obj) DICT[norm(k)] = obj[k];
    if (patterns) PATTERNS = PATTERNS.concat(patterns);
    if (ready) applyAll();
  };

  var lang = 'en';
  try {
    var saved = localStorage.getItem('servify_lang');
    if (saved === 'ms' || saved === 'en') lang = saved;
    else if (/^ms\b/i.test(navigator.language || '')) lang = 'ms';
  } catch (e) {}

  // Leading emoji/symbols and trailing arrows are kept around the translated words.
  var SPLIT = /^((?:[^\p{L}\p{N}]|\p{Extended_Pictographic})*)([\s\S]*?)([\s→←↗]*)$/u;
  function translate(en) {
    if (lang !== 'ms' || !en) return en;
    var m = SPLIT.exec(en);
    if (!m) return en;
    var core = norm(m[2]);
    if (!core) return en;
    var hit = DICT[core];
    if (hit != null) return m[1] + hit + m[3];
    for (var p = 0; p < PATTERNS.length; p++) {
      var r = PATTERNS[p].re.exec(core);
      if (r) return m[1] + PATTERNS[p].ms.replace(/\$(\d)/g, function (_, n) { return translate(r[+n] || ''); }) + m[3];
    }
    return en;
  }
  window.t = translate;
  window.servifyLang = function () { return lang; };

  var REJECT = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CODE: 1, svg: 1, SVG: 1 };
  var TEXT_SKIP = { TEXTAREA: 1 };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var ORIG = '__svEn', OUT = '__svOut';

  function optedOut(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (REJECT[e.nodeName] || e.hasAttribute('data-no-i18n') || e.isContentEditable) return true;
    }
    return false;
  }
  function doText(node) {
    var par = node.parentNode;
    if (!par || par.nodeType !== 1 || TEXT_SKIP[par.nodeName] || optedOut(par)) return;
    var cur = node.nodeValue;
    if (node[ORIG] == null || cur !== node[OUT]) node[ORIG] = cur;          // page changed it → new English
    if (par.nodeName === 'OPTION' && !par.hasAttribute('value')) par.setAttribute('value', norm(node[ORIG]));
    var out = translate(node[ORIG]);
    if (out !== cur) node.nodeValue = out;
    node[OUT] = out;
  }
  function doAttrs(el) {
    if (el.hasAttribute('data-no-i18n') || (el.parentNode && el.parentNode.nodeType === 1 && optedOut(el.parentNode))) return;
    for (var a = 0; a < ATTRS.length; a++) {
      var name = ATTRS[a];
      if (!el.hasAttribute(name)) continue;
      var k = ORIG + name, cur = el.getAttribute(name);
      if (el[k] == null || cur !== el[k + 'o']) el[k] = cur;
      var out = translate(el[k]);
      if (out !== cur) el.setAttribute(name, out);
      el[k + 'o'] = out;
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doAttrs(root);
    if (optedOut(root)) return;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (n.nodeType === 1) return (REJECT[n.nodeName] || n.hasAttribute('data-no-i18n')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        return (/\S/.test(n.nodeValue) || n[ORIG] != null) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    var n;
    while ((n = tw.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }

  var observer = null, titleEn = null;
  var OBS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };
  function applyAll() {
    document.documentElement.setAttribute('lang', lang === 'ms' ? 'ms' : 'en');
    document.documentElement.setAttribute('data-lang', lang);
    if (titleEn == null) titleEn = document.title;
    document.title = translate(titleEn);
    if (observer) observer.disconnect();
    walk(document.body);
    syncSwitches();
    if (observer) observer.observe(document.body, OBS);
  }
  function onMut(recs) {
    observer.disconnect();
    for (var i = 0; i < recs.length; i++) {
      var r = recs[i];
      if (r.type === 'childList') for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
      else if (r.type === 'characterData') doText(r.target);
      else doAttrs(r.target);
    }
    buildSwitches();
    observer.observe(document.body, OBS);
  }

  function setLang(code) {
    if (code !== 'ms' && code !== 'en') return;
    lang = code;
    try { localStorage.setItem('servify_lang', code); } catch (e) {}
    applyAll();
    try { window.dispatchEvent(new CustomEvent('servify:lang', { detail: code })); } catch (e) {}
  }
  window.servifySetLang = setLang;
  window.toggleLang = function () { setLang(lang === 'ms' ? 'en' : 'ms'); };

  /* ── Switch UI ── */
  function buildSwitches() {
    var spots = document.querySelectorAll('[data-lang-switch]');
    for (var i = 0; i < spots.length; i++) {
      var s = spots[i];
      if (s.__svBuilt) continue;
      s.__svBuilt = true;
      s.setAttribute('data-no-i18n', '');
      if (s.getAttribute('data-lang-switch') === 'choice') {
        s.innerHTML = '<div class="sv-lang-choice" role="radiogroup" aria-label="Bahasa / Language">' +
          '<button type="button" role="radio" data-set-lang="en">English</button>' +
          '<button type="button" role="radio" data-set-lang="ms">Bahasa Melayu</button></div>';
      } else {
        s.innerHTML = '<button type="button" class="sv-lang-btn" data-toggle-lang aria-label="Tukar bahasa / Switch language"></button>';
      }
    }
    syncSwitches();
  }
  function syncSwitches() {
    var b = document.querySelectorAll('[data-toggle-lang], .lang-toggle');
    for (var i = 0; i < b.length; i++) {
      b[i].setAttribute('data-no-i18n', '');
      b[i].textContent = lang === 'ms' ? 'EN' : 'BM';
      b[i].setAttribute('title', lang === 'ms' ? 'Switch to English' : 'Tukar ke Bahasa Melayu');
    }
    var c = document.querySelectorAll('[data-set-lang]');
    for (var j = 0; j < c.length; j++) {
      var on = c[j].getAttribute('data-set-lang') === lang;
      c[j].classList.toggle('on', on);
      c[j].setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-toggle-lang],[data-set-lang]');
    if (!t) return;
    e.preventDefault();
    if (t.hasAttribute('data-toggle-lang')) window.toggleLang();
    else setLang(t.getAttribute('data-set-lang'));
  });

  var css = document.createElement('style');
  css.textContent =
    '.sv-lang-btn{display:inline-flex;align-items:center;justify-content:center;min-width:42px;height:36px;padding:0 12px;border:1.5px solid var(--border,#e2ddd5);border-radius:8px;background:#fff;color:var(--ink,#1c0d05);font:inherit;font-size:13px;font-weight:700;letter-spacing:.02em;cursor:pointer}' +
    '.sv-lang-btn:hover{border-color:var(--accent,#e8521a);color:var(--accent,#e8521a)}' +
    '.sv-lang-choice{display:inline-flex;padding:3px;border:1.5px solid var(--border,#e2ddd5);border-radius:10px;background:#fff;gap:2px}' +
    '.sv-lang-choice button{border:0;background:transparent;font:inherit;font-size:13.5px;font-weight:600;color:var(--muted,#7a7570);padding:7px 14px;border-radius:7px;cursor:pointer}' +
    '.sv-lang-choice button.on{background:var(--ink,#1c0d05);color:#fff}' +
    'html[data-lang=ms] .nav-links{gap:24px!important}html[data-lang=ms] .nav-links a{white-space:nowrap}' +
    '@media(max-width:700px){html[data-lang=ms] .hero h1{font-size:clamp(1.8rem,7.6vw,2.4rem)!important;overflow-wrap:anywhere}html[data-lang=ms] .section-title{overflow-wrap:anywhere}}';
  (document.head || document.documentElement).appendChild(css);

  function start() {
    ready = true;
    observer = new MutationObserver(onMut);
    buildSwitches();
    applyAll();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
