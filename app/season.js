/* Servify seasonal theme. Christmas until 31 Dec 2026, with a live "2027 in hh:mm:ss" countdown all day on 31 Dec.
   At midnight the page switches straight to New Year (fireworks, confetti, party hat, gold/orange bunting under the top bar,
   faint "2027" watermark) from 1 to 7 Jan 2027 (Malaysia time), then nothing. Previews: ?theme=countdown, ?theme=newyear, ?theme=xmas.
   Christmas theme: Santa hat on the logo, twinkling lights under the menu bar,
   Santa's sleigh and reindeer flying across the top, a faint "Merry Christmas" watermark,
   gentle snow and a short greeting. Switches itself off after 31 Dec 2026 (Malaysia time). */
(function () {
  var SV_APP = /^\/app(\/|$)/.test(location.pathname) || location.protocol === 'capacitor:' || location.hostname === 'localhost' && !!document.getElementById('app');
  var SV_LOGOS = '.nav-logo, .head .logo i';
  function svWatch(fn) { if (!SV_APP || !window.MutationObserver) return; var q = false; new MutationObserver(function () { if (q) return; q = true; requestAnimationFrame(function () { q = false; fn(); }); }).observe(document.body, { childList: true, subtree: true }); }
  try {
    var END = Date.UTC(2026, 11, 31, 16, 0, 0);   // 1 Jan 2027 00:00 MYT: Christmas ends, New Year starts
    var NY_END = Date.UTC(2027, 0, 7, 16, 0, 0);  // 8 Jan 2027 00:00 MYT: New Year theme ends
    var CD_START = Date.UTC(2026, 11, 30, 16, 0, 0); // 31 Dec 2026 00:00 MYT: New Year countdown starts
    var q = (location.search.match(/[?&]theme=(xmas|newyear|countdown)/) || [])[1]; // preview: ?theme=newyear or ?theme=countdown (15-second countdown)
    var now = Date.now();
    if (q === 'newyear' || (!q && now >= END && now < NY_END)) { newYear(); return; }
    if (q !== 'xmas' && q !== 'countdown' && now >= END) return;
    var cdOn = q === 'countdown' || (!q && now >= CD_START && now < END);
    var xmasOff = false;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var ms = (document.documentElement.lang || '').toLowerCase().indexOf('ms') === 0 ||
      (function () { try { return localStorage.getItem('servify_lang') === 'ms'; } catch (e) { return false; } })();

    var css = document.createElement('style');
    css.textContent = [
      '.sv-xmas-hat{position:absolute;left:-15px;top:-23px;width:46px;height:38px;transform:rotate(-16deg);pointer-events:none;z-index:3;filter:drop-shadow(0 2px 2px rgba(0,0,0,.25))}',
      '.sv-xmas-lights{position:absolute;left:0;right:0;bottom:-13px;height:16px;pointer-events:none;z-index:5;overflow:hidden}',
      '.sv-xmas-lights svg{display:block;width:100%;height:16px}',
      '.sv-xmas-bulb{animation:svTw 1.6s ease-in-out infinite}',
      '@keyframes svTw{0%,100%{opacity:1}50%{opacity:.35}}',
      '.sv-xmas-sky{position:fixed;left:0;right:0;top:78px;height:90px;pointer-events:none;z-index:8999;overflow:hidden}',
      '.sv-xmas-sleigh{position:absolute;top:8px;left:0;width:340px;height:80px;transform:translateX(105vw);will-change:transform}',
      '.sv-xmas-sleigh.fly{animation:svFly 15s linear forwards}',
      '.sv-xmas-sleigh .bob{animation:svBob 1.4s ease-in-out infinite}',
      '.sv-xmas-sleigh .leg{transform-box:fill-box;transform-origin:top center;animation:svLeg .45s ease-in-out infinite alternate}',
      '.sv-xmas-sleigh .nose{animation:svNose 1s ease-in-out infinite}',
      '.sv-xmas-sleigh .spark{animation:svSpark 1.2s linear infinite}',
      '@keyframes svFly{0%{transform:translateX(105vw) translateY(14px)}50%{transform:translateX(40vw) translateY(-4px)}100%{transform:translateX(-380px) translateY(10px)}}',
      '@keyframes svBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}',
      '@keyframes svLeg{from{transform:rotate(-18deg)}to{transform:rotate(22deg)}}',
      '@keyframes svNose{0%,100%{opacity:1}50%{opacity:.45}}',
      '@keyframes svSpark{0%{opacity:0;transform:translate(0,0) scale(.6)}30%{opacity:1}100%{opacity:0;transform:translate(26px,10px) scale(.2)}}',
      '.sv-xmas-mark{position:fixed;inset:0;pointer-events:none;z-index:1;display:flex;flex-direction:column;justify-content:space-around;align-items:center;overflow:hidden;' +
        'font-family:Syne,sans-serif;font-weight:800;letter-spacing:-.03em;color:#c1121f;opacity:.045;mix-blend-mode:multiply;user-select:none}',
      '.sv-xmas-mark span{display:block;white-space:nowrap;font-size:clamp(34px,7.5vw,118px);line-height:1;transform:rotate(-8deg)}' +
      '.sv-xmas-mark span:nth-child(2){margin-left:18vw}.sv-xmas-mark span:nth-child(3){margin-right:18vw}',
      '.sv-xmas-snow{position:fixed;inset:0;pointer-events:none;z-index:9000}',
      '.sv-xmas-bar{position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:9001;background:linear-gradient(135deg,#c1121f,#8d0b14);color:#fff;font:600 14px/1.3 inherit;padding:10px 12px 10px 16px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.2);display:flex;align-items:center;gap:10px;max-width:calc(100% - 32px);border:2px solid #fff}',
      '.sv-xmas-bar button{background:rgba(255,255,255,.22);border:0;color:#fff;width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:14px;line-height:1;flex:none}',
      (SV_APP ? '.sv-xmas-bar{top:auto!important;bottom:96px}' : '') + '.head .logo i{position:relative;overflow:visible!important}.head .logo i .sv-xmas-hat{width:30px!important;height:25px!important;left:-11px!important;top:-16px!important}.head .logo i .sv-ny-hat{width:20px!important;height:24px!important;left:-7px!important;top:-13px!important}' +
      '@media(max-width:700px){.sv-xmas-hat{width:38px;height:31px;left:-12px;top:-19px}.sv-xmas-sky{top:62px}' +
        '.sv-xmas-sleigh{width:220px;height:52px}.sv-xmas-sleigh.fly{animation-name:svFlyM}' +
        '@keyframes svFlyM{0%{transform:translateX(105vw) translateY(10px)}50%{transform:translateX(35vw) translateY(-2px)}100%{transform:translateX(-260px) translateY(8px)}}' +
        '.sv-xmas-bar{top:76px;font-size:13px}}'
    ].join('');
    document.head.appendChild(css);

    function onReady(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }

    var HAT = '<svg class="sv-xmas-hat" viewBox="0 0 64 52" aria-hidden="true">' +
      '<path d="M8 40 C12 18 26 4 44 6 C52 7 58 14 57 22 C56 27 52 29 50 26 C48 20 44 17 38 19 C28 22 22 30 20 40 Z" fill="#d62828"/>' +
      '<path d="M20 38 C24 28 30 22 38 20" stroke="#a4161a" stroke-width="2.5" fill="none" opacity=".55"/>' +
      '<circle cx="53" cy="27" r="7" fill="#fff"/><circle cx="51" cy="25" r="2.5" fill="#f1f1f1"/>' +
      '<rect x="3" y="36" width="38" height="12" rx="6" fill="#fff"/>' +
      '<rect x="3" y="43" width="38" height="5" rx="2.5" fill="#e9e9e9"/></svg>';

    function reindeer(x, lead) {
      return '<g transform="translate(' + x + ',0)">' +
        '<g class="leg"><rect x="13" y="38" width="3" height="13" rx="1.5" fill="#5a3420"/></g>' +
        '<g class="leg" style="animation-delay:-.22s"><rect x="18" y="38" width="3" height="13" rx="1.5" fill="#4a2a19"/></g>' +
        '<g class="leg" style="animation-delay:-.22s"><rect x="34" y="37" width="3" height="13" rx="1.5" fill="#5a3420"/></g>' +
        '<g class="leg"><rect x="39" y="37" width="3" height="13" rx="1.5" fill="#4a2a19"/></g>' +
        '<ellipse cx="28" cy="33" rx="17" ry="8" fill="#7a4a2e"/>' +
        '<ellipse cx="29" cy="36" rx="11" ry="4" fill="#c8a27a" opacity=".55"/>' +
        '<path d="M44 31 q6 -2 6 3" fill="#c8a27a"/>' +
        '<path d="M15 29 L8 16 L14 14 L20 27 Z" fill="#7a4a2e"/>' +
        '<ellipse cx="7" cy="14" rx="7" ry="4.5" fill="#7a4a2e"/>' +
        '<circle cx="6" cy="12.5" r="1" fill="#1a1208"/>' +
        '<path d="M9 10 L12 1 M11 5 L15 2 M10 7 L6 1 M7.5 4 L4 3" stroke="#5a3420" stroke-width="1.8" stroke-linecap="round" fill="none"/>' +
        (lead ? '<circle class="nose" cx="0.5" cy="15" r="6" fill="#ff2d2d" opacity=".3"/><circle class="nose" cx="0.5" cy="15" r="3" fill="#ff2d2d"/>' : '<circle cx="0.5" cy="15" r="2" fill="#2a1a10"/>') +
        '<path d="M18 28 Q20 34 26 34" stroke="#d4a017" stroke-width="1.6" fill="none"/>' +
        '</g>';
    }
    var SLEIGH = '<svg class="sv-xmas-sleigh" viewBox="0 0 340 80" aria-hidden="true"><g class="bob">' +
      reindeer(0, true) + reindeer(58, false) + reindeer(116, false) +
      '<path d="M20 30 C80 34 140 34 205 44" stroke="#d4a017" stroke-width="1.4" fill="none"/>' +
      '<path d="M200 62 L300 62 Q312 62 312 52" stroke="#d4a017" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M200 62 Q192 62 194 55" stroke="#d4a017" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M205 36 Q207 56 232 56 L292 56 Q304 56 304 44 L304 30 L276 30 Q273 41 258 41 L222 41 Q212 41 211 33 Z" fill="#c1121f"/>' +
      '<path d="M222 47 L292 47" stroke="#d4a017" stroke-width="2" opacity=".8"/>' +
      '<circle cx="296" cy="22" r="11" fill="#8d5524"/><path d="M290 13 q6 -6 12 0" stroke="#d4a017" stroke-width="2" fill="none"/>' +
      '<rect x="281" y="14" width="10" height="10" rx="1.5" fill="#2a9d8f"/><rect x="285" y="14" width="2" height="10" fill="#e9c46a"/>' +
      '<ellipse cx="268" cy="28" rx="11" ry="12" fill="#d62828"/>' +
      '<rect x="257" y="30" width="22" height="4" fill="#fff"/>' +
      '<circle cx="268" cy="12" r="6.5" fill="#f1c27d"/>' +
      '<path d="M262 14 Q268 24 274 14 Z" fill="#fff"/>' +
      '<path d="M261 10 L275 10 L270 0 Q266 -2 262 6 Z" fill="#d62828"/><circle cx="262" cy="5" r="2.5" fill="#fff"/><rect x="260" y="8.5" width="16" height="3" rx="1.5" fill="#fff"/>' +
      '<path d="M258 24 Q248 26 236 36" stroke="#d62828" stroke-width="5" stroke-linecap="round" fill="none"/>' +
      '<circle class="spark" cx="318" cy="40" r="2.2" fill="#ffd166"/><circle class="spark" cx="322" cy="30" r="1.6" fill="#fff" style="animation-delay:-.4s"/><circle class="spark" cx="314" cy="50" r="1.8" fill="#ffd166" style="animation-delay:-.8s"/>' +
      '</g></svg>';

    function lightsSvg(width) {
      var colors = ['#e63946', '#2a9d8f', '#ffd166', '#4361ee', '#f77f00'];
      var step = 34, n = Math.ceil(width / step) + 1, wire = 'M0 2 ', bulbs = '';
      for (var i = 0; i < n; i++) {
        var x = i * step, mid = x + step / 2;
        wire += 'Q' + mid + ' 8 ' + (x + step) + ' 2 ';
        bulbs += '<g class="sv-xmas-bulb" style="animation-delay:' + (-(i % 5) * 0.32).toFixed(2) + 's"><rect x="' + (mid - 1.5) + '" y="4.5" width="3" height="2.5" fill="#333"/>' +
          '<ellipse cx="' + mid + '" cy="10.5" rx="3.2" ry="4.6" fill="' + colors[i % colors.length] + '"/><ellipse cx="' + (mid - 1) + '" cy="9" rx="1" ry="1.6" fill="#fff" opacity=".6"/></g>';
      }
      return '<svg viewBox="0 0 ' + (n * step) + ' 16" preserveAspectRatio="xMinYMid slice" aria-hidden="true"><path d="' + wire + '" stroke="#2d2d2d" stroke-width="1.2" fill="none"/>' + bulbs + '</svg>';
    }

    onReady(function () {
      // 1. Santa hat on every Servify logo
      function hats() { if (xmasOff) return; document.querySelectorAll(SV_LOGOS).forEach(function (el) {
        if (el.querySelector('.sv-xmas-hat')) return;
        if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
        if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
        el.insertAdjacentHTML('afterbegin', HAT);
      });
        if (SV_APP) document.querySelectorAll('.head').forEach(function (h) {
          if (!h.querySelector('.logo') || h.querySelector('.sv-xmas-lights')) return;
          if (getComputedStyle(h).position === 'static') h.style.position = 'relative';
          var l = document.createElement('div'); l.className = 'sv-xmas-lights'; l.innerHTML = lightsSvg(Math.max(innerWidth, 320)); h.appendChild(l);
        });
      }
      hats(); svWatch(hats);

      // 2. Lights under the top menu bar
      var logo = document.querySelector('.nav-logo');
      var nav = logo && logo.closest('nav, header, .topbar, .navbar');
      if (nav && !nav.querySelector('.sv-xmas-lights')) {
        if (getComputedStyle(nav).position === 'static') nav.style.position = 'relative';
        var lw = document.createElement('div'); lw.className = 'sv-xmas-lights';
        lw.innerHTML = lightsSvg(Math.max(innerWidth, 320));
        nav.appendChild(lw);
      }

      // 4. Greeting (once per visit)
      var seen = false; try { seen = sessionStorage.getItem('sv_xmas_bar') === '1'; } catch (e) {}
      if (cdOn) countdown();
      if (!seen && !cdOn) {
        var bar = document.createElement('div');
        bar.className = 'sv-xmas-bar'; bar.setAttribute('role', 'status');
        bar.innerHTML = '<span>🎄 ' + (ms ? 'Selamat Hari Krismas daripada Servify! 🎅' : 'Merry Christmas from Servify! 🎅') + '</span><button type="button" aria-label="Close">✕</button>';
        var done = function () { if (bar.isConnected) bar.remove(); try { sessionStorage.setItem('sv_xmas_bar', '1'); } catch (e) {} };
        bar.querySelector('button').onclick = done;
        document.body.appendChild(bar);
        setTimeout(done, 9000);
      }

      if (reduce) return; // no moving decorations for visitors who prefer less motion

      // 5. Santa's sleigh: soon after load, then every ~40 seconds
      var sky = document.createElement('div'); sky.className = 'sv-xmas-sky'; sky.innerHTML = SLEIGH;
      document.body.appendChild(sky);
      var sl = sky.firstChild;
      function fly() { sl.classList.remove('fly'); void sl.offsetWidth; sl.classList.add('fly'); }
      sl.addEventListener('animationend', function (e) { if (/^svFly/.test(e.animationName)) setTimeout(fly, 25000); });
      setTimeout(fly, seen ? 1500 : 9600); // first flight after the greeting has gone

      // 6. Snow
      var c = document.createElement('canvas'); c.className = 'sv-xmas-snow'; c.setAttribute('aria-hidden', 'true');
      document.body.appendChild(c);
      var ctx = c.getContext('2d'), W = 0, H = 0, flakes = [], dpr = Math.min(window.devicePixelRatio || 1, 2);
      function size() { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      size(); addEventListener('resize', size);
      var n = W < 600 ? 40 : 80;
      for (var i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 1.4 + Math.random() * 2.8, s: 0.35 + Math.random() * 1, d: Math.random() * 6.28 });
      var last = 0;
      function tick(t) {
        requestAnimationFrame(tick);
        if (document.hidden || t - last < 33) return; // ~30 fps, light on battery
        last = t;
        ctx.clearRect(0, 0, W, H);
        for (var j = 0; j < flakes.length; j++) {
          var f = flakes[j]; f.y += f.s; f.d += 0.012; f.x += Math.sin(f.d) * 0.5;
          if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 0.8, 0, 6.283); ctx.fillStyle = 'rgba(150,170,195,.35)'; ctx.fill();
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fillStyle = '#ffffff'; ctx.fill();
        }
      }
      requestAnimationFrame(tick);
    });

    // 31 Dec: live countdown to 2027. At midnight the Christmas decorations go and the New Year show starts on the spot.
    function countdown() {
      var target = q === 'countdown' ? Date.now() + 15000 : END;
      var cs = document.createElement('style');
      cs.textContent = '.sv-cd{position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:9002;display:flex;align-items:center;gap:10px;padding:8px 10px 8px 16px;border-radius:999px;' +
        'background:linear-gradient(135deg,#1c0d05,#3d2c12);color:#fff;border:2px solid #ffd166;box-shadow:0 8px 24px rgba(0,0,0,.28);font:600 13px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;width:max-content;max-width:calc(100vw - 24px);white-space:nowrap;box-sizing:border-box}' +
        '.sv-cd span{white-space:nowrap}@media(max-width:380px){.sv-cd{gap:7px;padding:6px 8px 6px 12px;font-size:12px}.sv-cd b{font-size:15px}}' +
        '.sv-cd b{font:800 17px/1 Syne,system-ui,sans-serif;color:#ffd166;font-variant-numeric:tabular-nums;letter-spacing:.02em}' +
        '.sv-cd button{background:rgba(255,209,102,.2);border:0;color:#ffd166;width:24px;height:24px;border-radius:50%;cursor:pointer;font-size:13px;line-height:1;flex:none}' +
        '.sv-cd.final b{color:#e8521a;animation:svCdP .5s ease-in-out infinite alternate}@keyframes svCdP{to{transform:scale(1.18)}}' +
        '@media(max-width:700px){.sv-cd{top:76px}}' + (SV_APP ? '.sv-cd{top:calc(env(safe-area-inset-top,0px) + 76px)}' : '');
      document.head.appendChild(cs);
      var cd = document.createElement('div'); cd.className = 'sv-cd'; cd.setAttribute('aria-hidden', 'true');
      cd.innerHTML = '<span>🎆 ' + (ms ? 'Tahun Baru 2027 dalam' : '2027 in') + '</span><b>--:--:--</b><button type="button" aria-label="Close">✕</button>';
      var hidden = false; try { hidden = sessionStorage.getItem('sv_cd') === '1'; } catch (e) {}
      if (hidden) cd.style.display = 'none';
      cd.querySelector('button').onclick = function () { cd.style.display = 'none'; try { sessionStorage.setItem('sv_cd', '1'); } catch (e) {} };
      document.body.appendChild(cd);
      var t = cd.querySelector('b');
      function pad(n) { return (n < 10 ? '0' : '') + n; }
      function upd() {
        var s = Math.max(0, Math.ceil((target - Date.now()) / 1000));
        t.textContent = pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
        if (s <= 10) cd.classList.add('final');
        if (s === 0) {
          clearInterval(iv); xmasOff = true;
          document.querySelectorAll('.sv-cd, [class^="sv-xmas"], [class*=" sv-xmas"]').forEach(function (e) { e.remove(); });
          newYear(true);
        }
      }
      var iv = setInterval(upd, 1000); upd();
    }

    function newYear(live) {
      var reduce2 = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var ms2 = (document.documentElement.lang || '').toLowerCase().indexOf('ms') === 0 ||
        (function () { try { return localStorage.getItem('servify_lang') === 'ms'; } catch (e) { return false; } })();
      var st = document.createElement('style');
      st.textContent =
        '.sv-ny-hat{position:absolute;left:-12px;top:-17px;width:30px;height:34px;transform:rotate(-18deg);pointer-events:none;z-index:3;filter:drop-shadow(0 2px 2px rgba(0,0,0,.25))}' +
        (SV_APP ? '.sv-ny-bar{top:auto!important;bottom:96px}' : '') + '.head .logo i{position:relative;overflow:visible!important}.head .logo i .sv-ny-hat{width:20px!important;height:24px!important;left:-7px!important;top:-13px!important}' +
        '.sv-ny-fx{position:fixed;inset:0;pointer-events:none;z-index:9000}' +
        '.sv-ny-bar{position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:9001;background:linear-gradient(135deg,#1a1208,#3d2c12);color:#ffd166;font:700 14px/1.3 inherit;padding:10px 12px 10px 16px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);display:flex;align-items:center;gap:10px;max-width:calc(100% - 32px);border:2px solid #ffd166}' +
        '.sv-ny-bar button{background:rgba(255,209,102,.2);border:0;color:#ffd166;width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:14px;line-height:1;flex:none}' +
        '.sv-ny-flags{position:absolute;left:0;right:0;bottom:-15px;height:18px;pointer-events:none;z-index:5;overflow:hidden}.sv-ny-flags svg{display:block;width:100%;height:18px}' +
        '.sv-ny-flag{transform-box:fill-box;transform-origin:top center;animation:svFlag 2.4s ease-in-out infinite alternate}@keyframes svFlag{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}' +
        '.sv-ny-mark{position:fixed;inset:0;pointer-events:none;z-index:1;display:flex;flex-direction:column;justify-content:space-around;align-items:center;overflow:hidden;' +
          'font-family:Syne,sans-serif;font-weight:800;letter-spacing:-.04em;color:#e8521a;opacity:.05;mix-blend-mode:multiply;user-select:none}' +
        '.sv-ny-mark span{display:block;white-space:nowrap;font-size:clamp(60px,14vw,220px);line-height:1;transform:rotate(-8deg)}.sv-ny-mark span:nth-child(2){margin-left:22vw}' +
        '@media(max-width:700px){.sv-ny-hat{width:26px;height:30px;left:-9px;top:-14px}.sv-ny-bar{top:76px;font-size:13px}}';
      // gold-and-orange party bunting under the top bar
      function flagsSvg(width) {
        var cols = ['#e8521a', '#ffd166', '#1c0d05', '#ffd166'], step = 26, n = Math.ceil(width / step) + 1, wire = 'M0 2 ', flags = '';
        for (var i = 0; i < n; i++) {
          var x = i * step;
          wire += 'Q' + (x + step / 2) + ' 6 ' + (x + step) + ' 2 ';
          flags += '<path class="sv-ny-flag" style="animation-delay:' + (-(i % 4) * 0.6).toFixed(1) + 's" d="M' + (x + 5) + ' 3 L' + (x + 21) + ' 3 L' + (x + 13) + ' 17 Z" fill="' + cols[i % 4] + '"/>';
        }
        return '<svg viewBox="0 0 ' + (n * step) + ' 18" preserveAspectRatio="xMinYMid slice" aria-hidden="true"><path d="' + wire + '" stroke="#b08a3e" stroke-width="1.2" fill="none"/>' + flags + '</svg>';
      }
      function addFlags(host) {
        if (!host || host.querySelector('.sv-ny-flags')) return;
        if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
        var d = document.createElement('div'); d.className = 'sv-ny-flags'; d.innerHTML = flagsSvg(Math.max(innerWidth, 320)); host.appendChild(d);
      }
      document.head.appendChild(st);
      var HATNY = '<svg class="sv-ny-hat" viewBox="0 0 40 48" aria-hidden="true">' +
        '<path d="M20 4 L36 44 L4 44 Z" fill="#ffd166"/>' +
        '<path d="M14 19 L26 19 M10 29 L30 29 M7 38 L33 38" stroke="#e8521a" stroke-width="3"/>' +
        '<circle cx="20" cy="5" r="5" fill="#e63946"/><circle cx="13" cy="24" r="1.6" fill="#4361ee"/><circle cx="25" cy="33" r="1.6" fill="#2a9d8f"/>' +
        '<rect x="2" y="42" width="36" height="5" rx="2.5" fill="#e8521a"/></svg>';
      function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
      ready(function () {
        function hats() { document.querySelectorAll(SV_LOGOS).forEach(function (el) {
          if (el.querySelector('.sv-ny-hat')) return;
          if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
          if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
          el.insertAdjacentHTML('afterbegin', HATNY);
        });
          if (SV_APP) document.querySelectorAll('.head').forEach(function (h) { if (h.querySelector('.logo')) addFlags(h); });
        }
        hats(); svWatch(hats);
        var lg = document.querySelector('.nav-logo');
        addFlags(lg && lg.closest('nav, header, .topbar, .navbar'));
        if (!document.querySelector('.sv-ny-mark')) {
          var mk = document.createElement('div'); mk.className = 'sv-ny-mark'; mk.setAttribute('aria-hidden', 'true');
          mk.innerHTML = '<span>2027</span><span>2027</span>'; document.body.appendChild(mk);
        }
        var seen = false; try { seen = sessionStorage.getItem('sv_ny_bar') === '1'; } catch (e) {}
        if (live || !seen) {
          var bar = document.createElement('div'); bar.className = 'sv-ny-bar'; bar.setAttribute('role', 'status');
          bar.innerHTML = '<span>🎆 ' + (ms2 ? 'Selamat Tahun Baru 2027 daripada Servify!' : 'Happy New Year 2027 from Servify!') + ' 🎉</span><button type="button" aria-label="Close">✕</button>';
          var done = function () { if (bar.isConnected) bar.remove(); try { sessionStorage.setItem('sv_ny_bar', '1'); } catch (e) {} };
          bar.querySelector('button').onclick = done; document.body.appendChild(bar); setTimeout(done, 9000);
        }
        if (reduce2) return;
        var c = document.createElement('canvas'); c.className = 'sv-ny-fx'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
        var ctx = c.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
        function size() { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
        size(); addEventListener('resize', size);
        var COLORS = ['#ffd166', '#e63946', '#4361ee', '#2a9d8f', '#f77f00', '#ff70a6', '#ffffff'];
        var confetti = [], sparks = [], rockets = [];
        var nC = W < 600 ? 30 : 60;
        for (var i = 0; i < nC; i++) confetti.push({ x: Math.random() * W, y: Math.random() * H, w: 4 + Math.random() * 4, h: 7 + Math.random() * 5, s: 0.6 + Math.random() * 1.2, a: Math.random() * 6.28, v: (Math.random() - 0.5) * 0.12, col: COLORS[i % COLORS.length], d: Math.random() * 6.28 });
        function launch() {
          var x = W * (0.15 + Math.random() * 0.7);
          rockets.push({ x: x, y: H * 0.55, vy: -(5.5 + Math.random() * 2), ty: H * (0.12 + Math.random() * 0.2), col: COLORS[Math.floor(Math.random() * (COLORS.length - 1))] });
        }
        function burst(x, y, col) {
          var n = W < 600 ? 50 : 70;
          for (var k = 0; k < n; k++) { var ang = (k / n) * 6.283, sp = 2 + Math.random() * 3.6; sparks.push({ x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1, col: Math.random() < 0.25 ? '#ffffff' : col }); }
        }
        // a short show when the page opens, then a firework every few seconds
        var shows = 0, showTimer = setInterval(function () { launch(); if (++shows >= 6) clearInterval(showTimer); }, 650);
        setInterval(function () { if (!document.hidden) launch(); }, 4200);
        var last = 0;
        function tick(t) {
          requestAnimationFrame(tick);
          if (document.hidden || t - last < 30) return;
          last = t;
          ctx.clearRect(0, 0, W, H);
          for (var r = rockets.length - 1; r >= 0; r--) {
            var rk = rockets[r]; rk.y += rk.vy;
            ctx.fillStyle = rk.col; ctx.beginPath(); ctx.arc(rk.x, rk.y, 2.2, 0, 6.283); ctx.fill();
            ctx.fillStyle = 'rgba(255,209,102,.5)'; ctx.fillRect(rk.x - 0.8, rk.y + 3, 1.6, 10);
            if (rk.y <= rk.ty) { burst(rk.x, rk.y, rk.col); rockets.splice(r, 1); }
          }
          for (var p2 = sparks.length - 1; p2 >= 0; p2--) {
            var sp2 = sparks[p2]; sp2.x += sp2.vx; sp2.y += sp2.vy; sp2.vy += 0.045; sp2.vx *= 0.985; sp2.life -= 0.013;
            if (sp2.life <= 0) { sparks.splice(p2, 1); continue; }
            ctx.globalAlpha = Math.max(sp2.life, 0); ctx.fillStyle = sp2.col; ctx.beginPath(); ctx.arc(sp2.x, sp2.y, 2.6, 0, 6.283); ctx.fill();
          }
          ctx.globalAlpha = 1;
          for (var j = 0; j < confetti.length; j++) {
            var f = confetti[j]; f.y += f.s; f.a += f.v; f.d += 0.02; f.x += Math.sin(f.d) * 0.6;
            if (f.y > H + 10) { f.y = -10; f.x = Math.random() * W; }
            ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.fillStyle = f.col; ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h * Math.abs(Math.cos(f.d))); ctx.restore();
          }
        }
        requestAnimationFrame(tick);
      });
    }
  } catch (e) { /* decoration only: never break the page */ }
})();
