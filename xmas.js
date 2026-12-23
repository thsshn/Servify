/* Servify Christmas theme — light snow, a Santa hat on the logo and a small greeting.
   Switches itself off after 31 Dec 2026 (Malaysia time), so nothing needs removing later. */
(function () {
  try {
    var END = Date.UTC(2026, 11, 31, 16, 0, 0); // 1 Jan 2027 00:00 MYT
    if (Date.now() >= END) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var ms = (document.documentElement.lang || '').toLowerCase().indexOf('ms') === 0 ||
      (function () { try { return localStorage.getItem('servify_lang') === 'ms'; } catch (e) { return false; } })();

    var css = document.createElement('style');
    css.textContent =
      '.sv-xmas-hat{position:absolute;left:-11px;top:-15px;width:34px;height:27px;transform:rotate(-22deg);pointer-events:none;z-index:2}' +
      '.sv-xmas-snow{position:fixed;inset:0;pointer-events:none;z-index:9000}' +
      '.sv-xmas-bar{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:9001;background:#b3261e;color:#fff;' +
      'font:600 14px/1.3 inherit;padding:10px 14px 10px 16px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;align-items:center;gap:10px;max-width:calc(100% - 32px)}' +
      '.sv-xmas-bar button{background:rgba(255,255,255,.2);border:0;color:#fff;width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:14px;line-height:1;flex:none}' +
      '@media(max-width:560px){.sv-xmas-bar{top:70px;font-size:13px}.sv-xmas-hat{width:24px;height:20px;left:-8px;top:-11px}}';
    document.head.appendChild(css);

    function onReady(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }

    onReady(function () {
      // 1. Santa hat on every Servify logo
      var hat = '<svg class="sv-xmas-hat" viewBox="0 0 60 48" aria-hidden="true">' +
        '<path d="M6 38 C14 14 30 4 46 8 C52 10 55 18 52 24 L40 22 C34 20 22 26 16 38 Z" fill="#d62828"/>' +
        '<circle cx="53" cy="24" r="6" fill="#fff"/>' +
        '<rect x="2" y="34" width="34" height="10" rx="5" fill="#fff"/></svg>';
      document.querySelectorAll('.nav-logo').forEach(function (el) {
        if (el.querySelector('.sv-xmas-hat')) return;
        if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
        el.style.display = el.style.display || 'inline-block';
        el.insertAdjacentHTML('afterbegin', hat);
      });

      // 2. Greeting (once per visit, can be closed)
      var seen = false; try { seen = sessionStorage.getItem('sv_xmas_bar') === '1'; } catch (e) {}
      if (!seen) {
        var bar = document.createElement('div');
        bar.className = 'sv-xmas-bar'; bar.setAttribute('role', 'status');
        bar.innerHTML = '<span>🎄 ' + (ms ? 'Selamat Hari Krismas daripada Servify!' : 'Merry Christmas from Servify!') + '</span><button type="button" aria-label="Close">✕</button>';
        bar.querySelector('button').onclick = function () { bar.remove(); try { sessionStorage.setItem('sv_xmas_bar', '1'); } catch (e) {} };
        document.body.appendChild(bar);
        setTimeout(function () { if (bar.isConnected) { bar.remove(); try { sessionStorage.setItem('sv_xmas_bar', '1'); } catch (e) {} } }, 9000);
      }

      // 3. Light snow (skipped if the visitor prefers less motion)
      if (reduce) return;
      var c = document.createElement('canvas'); c.className = 'sv-xmas-snow'; c.setAttribute('aria-hidden', 'true');
      document.body.appendChild(c);
      var ctx = c.getContext('2d'), W = 0, H = 0, flakes = [], dpr = Math.min(window.devicePixelRatio || 1, 2);
      function size() { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      size(); addEventListener('resize', size);
      var n = W < 600 ? 28 : 55;
      for (var i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.4, s: 0.3 + Math.random() * 0.9, d: Math.random() * 6.28 });
      var last = 0;
      function tick(t) {
        if (document.hidden) { requestAnimationFrame(tick); return; }
        if (t - last < 33) { requestAnimationFrame(tick); return; } // ~30 fps, light on battery
        last = t;
        ctx.clearRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.shadowColor = 'rgba(0,0,0,.12)'; ctx.shadowBlur = 2;
        for (var j = 0; j < flakes.length; j++) {
          var f = flakes[j]; f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.4;
          if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  } catch (e) { /* decoration only — never break the page */ }
})();
