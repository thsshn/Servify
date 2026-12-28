/* Servify Admin — operations add-on (Dec 2026)
 *  • 2-step login (authenticator app) for every staff account + sign-out after 30 min idle
 *  • Ctrl/⌘+K command search across people, providers, listings, IC checks and support requests
 *  • Live updates (Supabase Realtime) with a "Live" indicator
 *  • Claim a case so two staff never handle the same item, plus time-in-queue (SLA) warnings
 *  • Private staff notes and a full history timeline on every person, listing and IC check
 *  • Insights page (growth, enquiries, response & win rate, revenue, categories, cities, funnel)
 *  • Staff & permissions page
 * Loaded by admin.html before its main script; it only touches the console's globals once boot calls it.
 */
(function () {
  'use strict';
  var IDLE_MIN = 30;                // sign out after this many idle minutes
  var SLA = {                       // hours → [amber, red]
    listing: [12, 24], kyc: [12, 24], report: [12, 24], ticket: [8, 24], urgentTicket: [2, 6]
  };
  var H = 3600000;

  /* ───────────── helpers (console globals are used lazily) ───────────── */
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n) { return '<svg class="i"><use href="#i-' + n + '"/></svg>'; }
  function hoursSince(iso) { return iso ? (Date.now() - new Date(iso).getTime()) / H : 0; }
  function waitLabel(h) { return h < 1 ? Math.max(1, Math.round(h * 60)) + 'm' : h < 48 ? Math.round(h) + 'h' : Math.round(h / 24) + 'd'; }
  function slaChip(iso, kind) {
    var t = SLA[kind] || SLA.listing, h = hoursSince(iso);
    var cls = h >= t[1] ? 'ops-sla red' : h >= t[0] ? 'ops-sla amber' : 'ops-sla';
    return '<span class="' + cls + '" title="Time waiting — target is under ' + t[1] + 'h">' + ic('clock') + 'Waiting ' + waitLabel(h) + '</span>';
  }
  function slaState(iso, kind) { var t = SLA[kind] || SLA.listing, h = hoursSince(iso); return h >= t[1] ? 2 : h >= t[0] ? 1 : 0; }
  function staffName(uid) {
    if (!uid) return 'Someone';
    if (S.me && uid === S.me.id) return 'You';
    var u = (S.users || []).find(function (x) { return x.id === uid; });
    var p = (S.profiles || []).find(function (x) { return x.id === uid; });
    return (p && p.full_name) || (u && (u.full_name || u.email)) || 'Staff';
  }

  /* ───────────── extra icons ───────────── */
  function addIcons() {
    var sprite = document.querySelector('svg[aria-hidden="true"]');
    if (!sprite || document.getElementById('i-chart')) return;
    sprite.insertAdjacentHTML('beforeend',
      '<symbol id="i-chart" viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></symbol>' +
      '<symbol id="i-key" viewBox="0 0 24 24"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3 21 2"/><path d="m16 7 3 3"/><path d="m19 4 2 2"/></symbol>' +
      '<symbol id="i-note" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></symbol>' +
      '<symbol id="i-hand" viewBox="0 0 24 24"><path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/></symbol>');
  }

  /* ───────────── styles ───────────── */
  function addStyles() {
    if (document.getElementById('ops-css')) return;
    var st = document.createElement('style'); st.id = 'ops-css';
    st.textContent = [
      '.ops-sla{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:var(--muted);background:var(--grey-soft);border-radius:999px;padding:2px 8px;white-space:nowrap}',
      '.ops-sla svg.i{width:12px;height:12px}.ops-sla.amber{color:var(--amber);background:var(--amber-soft)}.ops-sla.red{color:var(--red);background:var(--red-soft)}',
      '.ops-claim{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;border-radius:999px;padding:2px 8px;background:var(--blue-soft);color:var(--blue);white-space:nowrap}',
      '.ops-claim.mine{background:var(--green-soft);color:var(--green)}.ops-claim svg.i{width:12px;height:12px}',
      '.ops-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}',
      '.ops-live{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);margin-right:4px}',
      '.ops-live i{width:8px;height:8px;border-radius:50%;background:var(--faint);display:inline-block}.ops-live.on i{background:var(--green);box-shadow:0 0 0 3px var(--green-soft)}',
      '.ops-searchbtn{display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 10px 0 12px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--muted);font-size:13px;min-width:220px;cursor:pointer}',
      '.ops-searchbtn:hover{border-color:#d9cfc4}.ops-searchbtn kbd{margin-left:auto}',
      '.ops-k{position:fixed;inset:0;z-index:70;background:rgba(28,13,5,.35);display:flex;justify-content:center;align-items:flex-start;padding:12vh 16px 16px}',
      '.ops-k-box{width:min(640px,100%);background:var(--panel);border-radius:14px;box-shadow:var(--shadow-lg);overflow:hidden}',
      '.ops-k-in{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line)}.ops-k-in input{flex:1;border:0;outline:none;font-size:16px;background:transparent}',
      '.ops-k-list{max-height:min(60vh,460px);overflow:auto;padding:6px}.ops-k-grp{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);padding:10px 10px 4px;font-weight:700}',
      '.ops-k-item{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:8px;cursor:pointer}.ops-k-item.on{background:var(--accent-soft)}',
      '.ops-k-item .t{font-weight:600}.ops-k-item .d{color:var(--muted);font-size:12px}.ops-k-item .r{margin-left:auto}.ops-k-foot{display:flex;gap:14px;padding:9px 14px;border-top:1px solid var(--line-2);font-size:11.5px;color:var(--muted);background:var(--cream)}',
      '.ops-tl{position:relative;margin-left:6px}.ops-tl-i{position:relative;padding:0 0 14px 18px;border-left:2px solid var(--line-2);font-size:13px}.ops-tl-i:last-child{border-left-color:transparent;padding-bottom:0}',
      '.ops-tl-i::before{content:"";position:absolute;left:-6px;top:3px;width:10px;height:10px;border-radius:50%;background:var(--panel);border:2px solid var(--faint)}',
      '.ops-tl-i.g::before{border-color:var(--green)}.ops-tl-i.r::before{border-color:var(--red)}.ops-tl-i.a::before{border-color:var(--accent)}.ops-tl-i.b::before{border-color:var(--blue)}',
      '.ops-tl-i .m{color:var(--muted);font-size:11.5px}',
      '.ops-note{background:#fffbeb;border:1px solid #fde9b8;border-radius:8px;padding:10px 12px;margin-bottom:8px;font-size:13px;white-space:pre-wrap}.ops-note .m{font-size:11.5px;color:#8a6d2b;margin-top:4px;display:flex;gap:8px}',
      '.ops-note .m button{color:#8a6d2b;text-decoration:underline;font-size:11.5px}',
      '.ops-notebox{display:flex;gap:8px;align-items:flex-end}.ops-notebox textarea{flex:1;min-height:60px;border:1px solid var(--line);border-radius:8px;padding:8px 10px;resize:vertical;font:inherit;font-size:13px;outline:none}',
      '.ops-notebox textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}',
      '.ops-claimbar{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:9px;background:var(--cream);border:1px solid var(--line-2);margin-bottom:14px;font-size:13px}',
      '.ops-range{display:inline-flex;background:var(--panel);border:1px solid var(--line);border-radius:9px;padding:3px;gap:2px}.ops-range button{padding:5px 11px;border-radius:6px;font-size:12.5px;font-weight:600;color:var(--muted)}.ops-range button.on{background:var(--ink);color:#fff}',
      '.ops-hbar{display:grid;grid-template-columns:140px 1fr 44px;gap:10px;align-items:center;font-size:13px;margin-bottom:8px}.ops-hbar .bar{height:8px;border-radius:99px;background:var(--line-2);overflow:hidden}.ops-hbar .bar i{display:block;height:100%;background:var(--accent);border-radius:99px}',
      '.ops-hbar .n{text-align:right;font-variant-numeric:tabular-nums;color:var(--ink-2)}',
      '.ops-funnel{display:grid;gap:8px}.ops-funnel .row{display:grid;grid-template-columns:170px 1fr 90px;gap:12px;align-items:center;font-size:13px}.ops-funnel .bar{height:26px;border-radius:6px;background:var(--accent-soft);position:relative;overflow:hidden}',
      '.ops-funnel .bar i{position:absolute;inset:0 auto 0 0;background:var(--accent);opacity:.85}.ops-funnel .v{text-align:right;font-weight:700}.ops-funnel .v span{font-weight:500;color:var(--muted);font-size:11.5px;display:block}',
      '.ops-delta{font-size:11.5px;font-weight:600;margin-left:6px}.ops-delta.up{color:var(--green)}.ops-delta.down{color:var(--red)}',
      '.ops-perm td,.ops-perm th{text-align:center}.ops-perm td:first-child,.ops-perm th:first-child{text-align:left}.ops-yes{color:var(--green);font-weight:700}.ops-no{color:var(--faint)}',
      '.ops-mfa{max-width:420px;text-align:left}.ops-mfa img{width:180px;height:180px;display:block;margin:12px auto;border:1px solid var(--line);border-radius:10px;padding:6px;background:#fff}',
      '.ops-mfa input{width:100%;height:44px;border:1px solid var(--line);border-radius:9px;text-align:center;font-size:22px;letter-spacing:.4em;font-variant-numeric:tabular-nums;outline:none;margin:10px 0}',
      '.ops-mfa input:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}.ops-mfa code{background:var(--cream);padding:2px 6px;border-radius:5px;font-size:12px;word-break:break-all}',
      '.ops-mfa ol{padding-left:18px;color:var(--ink-2);font-size:13px;display:grid;gap:4px;margin:8px 0}',
      '.ops-photos{display:flex;gap:8px;overflow-x:auto;margin:0 0 14px}.ops-photos img{width:120px;height:90px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}',
      '.ops-chat{max-height:55vh;overflow:auto;display:grid;gap:8px;margin-top:10px}.ops-cmsg{padding:8px 12px;border-radius:10px;background:var(--cream);font-size:13px;white-space:pre-wrap;max-width:85%}.ops-cmsg.p{justify-self:end;background:#fdeee6}.ops-cmsg .m{font-size:11px;color:var(--muted);margin-bottom:2px}',
      '@media(max-width:900px){.ops-live span{display:none}.ops-searchbtn{min-width:0}.ops-searchbtn span,.ops-searchbtn kbd{display:none}.ops-funnel .row{grid-template-columns:110px 1fr 70px}.ops-hbar{grid-template-columns:100px 1fr 36px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ═════════════ 1. 2-step login + idle sign-out ═════════════ */
  function gateCard(html) { var g = document.getElementById('gate'); g.classList.remove('hidden'); g.innerHTML = '<div class="gate-card ops-mfa">' + html + '</div>'; }
  function askCode(intro, extra) {
    return new Promise(function (resolve) {
      gateCard(intro + (extra || '') +
        '<label class="sr" for="ops-code">6-digit code</label><input id="ops-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000">' +
        '<p id="ops-mfa-err" style="color:var(--red);min-height:18px;margin:0 0 8px;font-size:13px"></p>' +
        '<button class="btn primary" id="ops-mfa-go" style="width:100%;justify-content:center">Verify</button>' +
        '<p style="margin:12px 0 0;font-size:12px"><a href="#" id="ops-mfa-out">Sign out</a></p>');
      var inp = document.getElementById('ops-code'), go = document.getElementById('ops-mfa-go');
      setTimeout(function () { inp.focus(); }, 50);
      inp.addEventListener('input', function () { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); if (inp.value.length === 6) go.click(); });
      go.addEventListener('click', function () { if (inp.value.length === 6) resolve({ code: inp.value, err: function (m) { document.getElementById('ops-mfa-err').textContent = m; inp.value = ''; inp.focus(); } }); });
      document.getElementById('ops-mfa-out').addEventListener('click', async function (e) { e.preventDefault(); await db.auth.signOut(); location.href = (window.SV_SIGNIN || '/index.html'); });
    });
  }
  async function verifyLoop(factorId, intro, extra) {
    for (;;) {
      var r = await askCode(intro, extra);
      var v = await db.auth.mfa.challengeAndVerify({ factorId: factorId, code: r.code });
      if (!v.error) return true;
      r.err('That code didn\'t work. Check your authenticator app and try the newest code.');
      await new Promise(function (ok) { setTimeout(ok, 1200); });
    }
  }
  window.adminOpsGate = async function () {
    addStyles();
    try {
      var lvl = await db.auth.mfa.getAuthenticatorAssuranceLevel();
      if (lvl.data && lvl.data.currentLevel === 'aal2') { startIdleTimer(); return true; }
      var fl = await db.auth.mfa.listFactors();
      var totp = ((fl.data && fl.data.totp) || []).filter(function (f) { return f.status === 'verified'; });
      if (totp.length) {
        await verifyLoop(totp[0].id, '<h1>2-step verification</h1><p>Open your authenticator app (Google Authenticator, Microsoft Authenticator or Authy) and enter the 6-digit code for <strong>Servify Admin</strong>.</p>');
        startIdleTimer(); return true;
      }
      // First time: set it up
      var old = ((fl.data && fl.data.all) || []).filter(function (f) { return f.status !== 'verified'; });
      for (var i = 0; i < old.length; i++) { try { await db.auth.mfa.unenroll({ factorId: old[i].id }); } catch (e) {} }
      var en = await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Servify Admin' });
      if (en.error) throw en.error;
      await verifyLoop(en.data.id,
        '<h1>Protect the admin console</h1><p>Every staff account now needs 2-step verification, so a stolen password alone can\'t open the console. This takes 1 minute and you only do it once per account.</p>' +
        '<ol><li>Install <strong>Google Authenticator</strong> or <strong>Microsoft Authenticator</strong> on your phone.</li><li>Tap <strong>+</strong> and scan this code.</li><li>Type the 6-digit code it shows.</li></ol>',
        '<img src="' + E(en.data.totp.qr_code) + '" alt="QR code for your authenticator app"><p style="font-size:12px;margin:0">Can\'t scan? Enter this key instead: <code>' + E(en.data.totp.secret) + '</code></p>');
      if (S.me) try { await db.from('admin_actions').insert({ admin_id: S.me.id, action: 'mfa_enrolled', target_table: 'profiles', target_id: S.me.id, details: {} }); } catch (e) {}
      startIdleTimer(); return true;
    } catch (e) {
      gateCard('<h1>2-step verification isn\'t available</h1><p>Supabase refused to set it up (' + E(e.message || e) + '). Turn on <strong>Authentication → Multi-Factor → TOTP</strong> in Supabase, then reload this page.</p>' +
        '<button class="btn" id="ops-skip" style="width:100%;justify-content:center">Continue without it for now</button>');
      return await new Promise(function (ok) { document.getElementById('ops-skip').addEventListener('click', function () { startIdleTimer(); ok(true); }); });
    }
  };

  var idleT = null, warnT = null;
  function startIdleTimer() {
    var reset = function () {
      clearTimeout(idleT); clearTimeout(warnT);
      warnT = setTimeout(function () { try { toast('You\'ll be signed out in 2 minutes unless you do something.', true); } catch (e) {} }, (IDLE_MIN - 2) * 60000);
      idleT = setTimeout(async function () { try { await db.auth.signOut(); } catch (e) {} location.href = (window.SV_SIGNIN || '/index.html') + '?signedout=idle'; }, IDLE_MIN * 60000);
    };
    ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, reset, { passive: true }); });
    reset();
  }

  /* ═════════════ start (after the console has loaded) ═════════════ */
  var started = false;
  window.adminOpsStart = function () {
    if (started) return; started = true;
    addIcons(); addStyles();
    S.claims = {}; S.insRange = 30; S.notesCache = {};
    PAGES.push({ id: 'insights', label: 'Insights', icon: 'chart', sub: 'How Servify is growing — signups, enquiries, revenue and where demand is' });
    PAGES.push({ id: 'staff', label: 'Staff & permissions', icon: 'key', sub: 'Who can use this console and what each role can do', adminOnly: true });
    // place them in the Platform group, before Activity log
    var ai = PAGES.findIndex(function (p) { return p.id === 'activity'; });
    if (ai > -1) { var ins = PAGES.splice(PAGES.length - 2, 2); PAGES.splice.apply(PAGES, [ai, 0].concat(ins)); }

    var baseRender = render;
    render = function () {
      if (S.page === 'insights' || S.page === 'staff') {
        var page = PAGES.find(function (p) { return p.id === S.page; });
        document.getElementById('page-title').textContent = page.label;
        document.getElementById('page-sub').textContent = page.sub;
        document.title = page.label + ' · Servify Admin';
        document.getElementById('view').innerHTML = S.page === 'insights' ? pInsights() : pStaff();
      } else baseRender();
      decorate();
    };
    wrapDrawers();
    addTopbar();
    loadClaims().then(function () { renderNav(); render(); });
    startRealtime();
    // pick up #insights / #staff if that's where we landed
    if (/^#(insights|staff)$/.test(location.hash)) route(); else { renderNav(); render(); }
  };

  /* ═════════════ 2. Ctrl+K search ═════════════ */
  function addTopbar() {
    var tb = document.querySelector('.topbar'); if (!tb || document.getElementById('ops-k-btn')) return;
    var spacer = tb.querySelector('.spacer');
    spacer.insertAdjacentHTML('afterend',
      '<span class="ops-live" id="ops-live" title="Updates appear automatically"><i></i><span>Connecting…</span></span>' +
      '<button class="ops-searchbtn" id="ops-k-btn" aria-label="Search everything">' + ic('search') + '<span>Search people, listings…</span><kbd>Ctrl K</kbd></button>');
    document.getElementById('ops-k-btn').addEventListener('click', openK);
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openK(); }
    });
  }
  function kIndex() {
    var out = [];
    (PAGES || []).forEach(function (p) { if (p.id && (!p.adminOnly || isAdmin())) out.push({ g: 'Go to', t: p.label, d: p.sub, k: (p.label + ' ' + p.sub).toLowerCase(), go: function () { location.hash = p.id; } }); });
    var seen = {};
    (S.users || []).forEach(function (u) { seen[u.id] = 1; out.push({ g: 'People', t: u.full_name || u.email, d: u.email + ' · ' + (u.role || 'seeker'), k: ((u.full_name || '') + ' ' + u.email).toLowerCase(), go: function () { openUser(u.id); } }); });
    (S.profiles || []).forEach(function (p) { if (seen[p.id]) return; out.push({ g: 'People', t: p.full_name || 'User', d: p.role || '', k: (p.full_name || '').toLowerCase(), go: function () { openUser(p.id); } }); });
    Object.keys(S.providers || {}).forEach(function (id) { var pr = S.providers[id]; if (pr.business_name) out.push({ g: 'Providers', t: pr.business_name, d: [pr.city, pr.state].filter(Boolean).join(', ') || 'Provider', k: (pr.business_name + ' ' + (pr.ssm || '') + ' ' + (pr.phone || '')).toLowerCase(), go: function () { openUser(id); } }); });
    (S.listings || []).forEach(function (l) { out.push({ g: 'Listings', t: l.title || 'Untitled', d: (l.category || '') + ' · ' + (l.location || '') + ' · ' + l.status, k: ((l.title || '') + ' ' + (l.category || '') + ' ' + (l.location || '') + ' ' + (l.provider_name || '') + ' ' + l.id).toLowerCase(), go: function () { openListing(l.id); } }); });
    (S.kyc || []).forEach(function (k) { out.push({ g: 'IC checks', t: k.full_name, d: 'IC ••' + (k.ic_last4 || '') + ' · ' + k.status, k: ((k.full_name || '') + ' ' + (k.business_name || '') + ' ' + (k.ic_last4 || '') + ' ' + (k.ssm_number || '')).toLowerCase(), go: function () { openKyc(k.id); } }); });
    (S.tickets || []).forEach(function (t) { out.push({ g: 'Support requests', t: t.subject, d: (t.email || '') + ' · ' + t.status, k: ((t.subject || '') + ' ' + (t.email || '') + ' ' + (t.message || '')).toLowerCase(), go: function () { location.hash = 'tickets'; } }); });
    return out;
  }
  function openK() {
    if (document.getElementById('ops-k')) return;
    var idx = kIndex(), sel = 0, results = [];
    var wrap = document.createElement('div'); wrap.className = 'ops-k'; wrap.id = 'ops-k';
    wrap.innerHTML = '<div class="ops-k-box" role="dialog" aria-modal="true" aria-label="Search"><div class="ops-k-in">' + ic('search') +
      '<input id="ops-k-q" placeholder="Search by name, email, listing, IC last 4, SSM, phone…" autocomplete="off"><kbd>Esc</kbd></div>' +
      '<div class="ops-k-list" id="ops-k-list"></div><div class="ops-k-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div></div>';
    document.body.appendChild(wrap);
    var q = document.getElementById('ops-k-q'), list = document.getElementById('ops-k-list');
    function close() { wrap.remove(); document.removeEventListener('keydown', onKey, true); }
    function draw() {
      var s = q.value.trim().toLowerCase();
      results = s ? idx.filter(function (r) { return s.split(/\s+/).every(function (w) { return r.k.indexOf(w) !== -1; }); }).slice(0, 40)
                  : idx.filter(function (r) { return r.g === 'Go to'; });
      if (sel >= results.length) sel = 0;
      var html = '', last = '';
      results.forEach(function (r, i) {
        if (r.g !== last) { html += '<div class="ops-k-grp">' + E(r.g) + '</div>'; last = r.g; }
        html += '<div class="ops-k-item' + (i === sel ? ' on' : '') + '" data-i="' + i + '"><div><div class="t">' + E(r.t) + '</div><div class="d">' + E(r.d) + '</div></div><span class="r">' + ic('chev') + '</span></div>';
      });
      list.innerHTML = html || '<div class="empty"><strong>No matches</strong>Try a name, email, or the last 4 digits of an IC.</div>';
      var on = list.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    }
    function pick(i) { var r = results[i]; if (!r) return; close(); r.go(); }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
    }
    document.addEventListener('keydown', onKey, true);
    q.addEventListener('input', function () { sel = 0; draw(); });
    list.addEventListener('click', function (e) { var it = e.target.closest('.ops-k-item'); if (it) pick(+it.getAttribute('data-i')); });
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    q.focus(); draw();
  }

  /* ═════════════ 3. Live updates ═════════════ */
  var rtTimer = null, pendingRefresh = false;
  function setLive(on, text) { var el = document.getElementById('ops-live'); if (!el) return; el.classList.toggle('on', on); el.querySelector('span').textContent = text; }
  function startRealtime() {
    try {
      var ch = db.channel('servify-admin-ops');
      ['listings', 'reports', 'support_tickets', 'provider_verifications', 'contacts'].forEach(function (t) {
        ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, onChange);
      });
      ch.on('postgres_changes', { event: '*', schema: 'public', table: 'case_claims' }, function () { loadClaims().then(function () { decorate(); }); });
      ch.subscribe(function (status) {
        if (status === 'SUBSCRIBED') setLive(true, 'Live');
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setLive(false, 'Offline — refreshes every 2 min');
      });
    } catch (e) { setLive(false, 'Offline — refreshes every 2 min'); }
  }
  function busy() { return document.querySelector('#modal-root .modal-wrap') || document.getElementById('ops-k') || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)); }
  function onChange() {
    clearTimeout(rtTimer);
    rtTimer = setTimeout(async function () {
      if (busy()) { pendingRefresh = true; return; }
      pendingRefresh = false;
      try { await refresh(false); } catch (e) {}
    }, 1500);
  }
  setInterval(function () { if (pendingRefresh && !busy()) onChange(); }, 5000);

  /* ═════════════ 4. Claims + SLA ═════════════ */
  async function loadClaims() {
    try {
      var r = await db.from('case_claims').select('*');
      S.claims = {};
      (r.data || []).forEach(function (c) { S.claims[c.target_type + ':' + c.target_id] = c; });
    } catch (e) {}
  }
  function claimOf(type, id) { return S.claims && S.claims[type + ':' + id]; }
  function claimChip(type, id) {
    var c = claimOf(type, id); if (!c) return '';
    var mine = S.me && c.admin_id === S.me.id;
    return '<span class="ops-claim' + (mine ? ' mine' : '') + '" title="Claimed ' + E(new Date(c.claimed_at).toLocaleString('en-MY')) + '">' + ic('hand') + (mine ? 'You\'re on it' : E(staffName(c.admin_id)) + ' is on it') + '</span>';
  }
  function claimBar(type, id) {
    var c = claimOf(type, id), mine = c && S.me && c.admin_id === S.me.id;
    var txt = !c ? 'Nobody is handling this yet.' : mine ? 'You claimed this ' + E(ago(c.claimed_at)) + '. Others can see you\'re on it.' : '<strong>' + E(staffName(c.admin_id)) + '</strong> claimed this ' + E(ago(c.claimed_at)) + '.';
    var btn = !c ? '<button class="btn sm primary" data-ops-claim="' + E(type) + '|' + E(id) + '">' + ic('hand') + 'Claim</button>'
      : (mine || isAdmin()) ? '<button class="btn sm" data-ops-release="' + E(type) + '|' + E(id) + '">' + (mine ? 'Release' : 'Take over') + '</button>' : '';
    return '<div class="ops-claimbar">' + ic('hand') + '<span style="flex:1">' + txt + '</span>' + btn + '</div>';
  }
  async function claim(type, id, takeover) {
    if (takeover) { await db.from('case_claims').delete().eq('target_type', type).eq('target_id', id); }
    var r = await db.from('case_claims').insert({ target_type: type, target_id: String(id), admin_id: S.me.id });
    if (r.error) {
      await loadClaims(); var c = claimOf(type, id);
      toast(c ? staffName(c.admin_id) + ' already claimed this.' : (r.error.message || 'Could not claim'), true);
    } else { toast('Claimed — others can see you\'re on it'); try { await db.from('admin_actions').insert({ admin_id: S.me.id, action: 'claim', target_table: type, target_id: String(id), details: {} }); } catch (e) {} }
    await loadClaims(); redrawOpen(); decorate();
  }
  async function release(type, id) {
    var c = claimOf(type, id), mine = c && c.admin_id === S.me.id;
    if (!mine) return claim(type, id, true);
    var r = await db.from('case_claims').delete().eq('target_type', type).eq('target_id', String(id));
    if (r.error) toast(r.error.message, true); else toast('Released');
    await loadClaims(); redrawOpen(); decorate();
  }
  // Items resolved → their claims are cleaned up so the list stays tidy
  async function tidyClaims() {
    var dead = [];
    Object.keys(S.claims || {}).forEach(function (k) {
      var c = S.claims[k], t = c.target_type, id = c.target_id, open = true;
      if (t === 'listing') { var l = listingById(id); open = l && l.status === 'pending'; }
      else if (t === 'kyc') { var kk = (S.kyc || []).find(function (x) { return x.id === id; }); open = kk && kk.status === 'pending'; }
      else if (t === 'ticket') { var tt = (S.tickets || []).find(function (x) { return x.id === id; }); open = tt && tt.status !== 'solved'; }
      else if (t === 'report') { var rr = (S.reports || []).find(function (x) { return x.id === id; }); open = rr && rr.status === 'open'; }
      if (!open && (c.admin_id === S.me.id || isAdmin())) dead.push(c);
    });
    for (var i = 0; i < dead.length; i++) { try { await db.from('case_claims').delete().eq('target_type', dead[i].target_type).eq('target_id', dead[i].target_id); delete S.claims[dead[i].target_type + ':' + dead[i].target_id]; } catch (e) {} }
  }

  function decorate() {
    var v = document.getElementById('view'); if (!v) return;
    tidyClaims();
    v.querySelectorAll('.ops-chips,.ops-claimbar,.ops-photos,[data-ops-chat]').forEach(function (n) { n.remove(); });
    // Review queue: list items + detail
    v.querySelectorAll('.q-item[data-q]').forEach(function (b) {
      var l = listingById(b.getAttribute('data-q')); if (!l || b.querySelector('.ops-chips')) return;
      b.insertAdjacentHTML('beforeend', '<div class="ops-chips">' + slaChip(l.created_at, 'listing') + claimChip('listing', l.id) + '</div>');
    });
    var qd = v.querySelector('.q-detail .panel-b');
    if (qd && S.queueId && !qd.querySelector('.ops-claimbar')) qd.insertAdjacentHTML('afterbegin', claimBar('listing', S.queueId));
    if (qd && S.queueId && !qd.querySelector('.ops-photos')) { var cb = qd.querySelector('.ops-claimbar'); (cb || qd.firstChild) && (cb ? cb.insertAdjacentHTML('afterend', photoStrip(listingById(S.queueId))) : qd.insertAdjacentHTML('afterbegin', photoStrip(listingById(S.queueId)))); }
    v.querySelectorAll('button[data-tact="reply"][data-id]').forEach(function (b) {
      var tk = (S.tickets || []).find(function (x) { return x.id === b.getAttribute('data-id'); });
      var mm = tk && /\[conversation ([0-9a-f-]{36})/.exec(tk.message || '');
      if (mm && !b.parentNode.querySelector('[data-ops-chat]')) b.insertAdjacentHTML('beforebegin', '<button class="btn sm" data-ops-chat="' + E(mm[1]) + '">View chat</button> ');
    });
    // IC checks
    v.querySelectorAll('tr[data-kyc-open]').forEach(function (tr) {
      var k = (S.kyc || []).find(function (x) { return x.id === tr.getAttribute('data-kyc-open'); });
      if (!k || k.status !== 'pending' || tr.querySelector('.ops-chips')) return;
      tr.cells[0].insertAdjacentHTML('beforeend', '<div class="ops-chips">' + slaChip(k.created_at, 'kyc') + claimChip('kyc', k.id) + '</div>');
    });
    // Support inbox
    v.querySelectorAll('button[data-tact="reply"][data-id]').forEach(function (b) {
      var tr = b.closest('tr'); var t = (S.tickets || []).find(function (x) { return x.id === b.getAttribute('data-id'); });
      if (!tr || !t || tr.querySelector('.ops-chips')) return;
      var urgent = ['safety', 'problem_with_provider'].indexOf(t.topic) > -1;
      var chips = (t.status === 'open' ? slaChip(t.created_at, urgent ? 'urgentTicket' : 'ticket') : '') + claimChip('ticket', t.id) +
        (t.status !== 'solved' ? (claimOf('ticket', t.id) ? '' : '<button class="btn sm ghost" data-ops-claim="ticket|' + E(t.id) + '" style="height:22px;padding:0 8px;font-size:11px">' + ic('hand') + 'Claim</button>') : '');
      tr.cells[0].insertAdjacentHTML('beforeend', '<div class="ops-chips">' + chips + '</div>');
    });
    // Reports
    v.querySelectorAll('.msg').forEach(function (m) {
      var btn = m.querySelector('[data-report]'); if (!btn || m.querySelector('.ops-chips')) return;
      var r = (S.reports || []).find(function (x) { return x.id === btn.getAttribute('data-report'); }); if (!r) return;
      var chips = (r.status === 'open' ? slaChip(r.created_at, 'report') : '') + claimChip('report', r.id) +
        (r.status === 'open' && !claimOf('report', r.id) ? '<button class="btn sm ghost" data-ops-claim="report|' + E(r.id) + '" style="height:22px;padding:0 8px;font-size:11px">' + ic('hand') + 'Claim</button>' : '');
      var top = m.querySelector('.top'); if (top) top.insertAdjacentHTML('afterend', '<div class="ops-chips">' + chips + '</div>');
    });
    // Overview: service levels panel
    if (S.page === 'overview' && !v.querySelector('#ops-sla-panel')) {
      var rows = [
        ['Listings waiting for review', (typeof pending === 'function' ? pending() : []).map(function (l) { return l.created_at; }), 'listing', 'queue'],
        ['IC checks waiting', (S.kyc || []).filter(function (k) { return k.status === 'pending'; }).map(function (k) { return k.created_at; }), 'kyc', 'ic'],
        ['Open support requests', (S.tickets || []).filter(function (t) { return t.status === 'open'; }).map(function (t) { return t.created_at; }), 'ticket', 'tickets'],
        ['Open reports', (S.reports || []).filter(function (r) { return r.status === 'open'; }).map(function (r) { return r.created_at; }), 'report', 'reports']
      ];
      var html = rows.map(function (r) {
        var n = r[1].length, late = r[1].filter(function (x) { return slaState(x, r[2]) === 2; }).length, soon = r[1].filter(function (x) { return slaState(x, r[2]) === 1; }).length;
        var oldest = n ? r[1].slice().sort()[0] : null;
        var st = late ? '<span class="badge b-red">' + late + ' overdue</span>' : soon ? '<span class="badge b-amber">' + soon + ' due soon</span>' : n ? '<span class="badge b-green">On time</span>' : '<span class="badge b-grey">Clear</span>';
        return '<a class="task" href="#' + r[3] + '" style="color:inherit"><div style="flex:1"><div class="t">' + E(r[0]) + '</div><div class="d">' + (n ? n + ' waiting · oldest ' + E(ago(oldest)) + ' · target under ' + SLA[r[2]][1] + 'h' : 'Nothing waiting') + '</div></div>' + st + '<span class="go">' + ic('chev') + '</span></a>';
      }).join('');
      var firstGrid = v.querySelector('.grid.two');
      if (firstGrid) firstGrid.insertAdjacentHTML('beforebegin', '<div class="panel" id="ops-sla-panel" style="margin-bottom:16px"><div class="panel-h"><h2>Service levels</h2><span class="sub">How long things have been waiting for the team</span></div>' + html + '</div>');
    }
  }

  /* ═════════════ Listing photos + reported chats ═════════════ */
  var MEDIA = 'https://cdxxltgowjlfbhcqjqkr.supabase.co/storage/v1/object/public/provider-media/';
  function photoStrip(l) {
    var ph = (l && l.photos || []).filter(function (p) { return /^listings\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/.test(p); });
    if (!ph.length) return '<div class="ops-photos"><span class="help">No photos uploaded.</span></div>';
    return '<div class="ops-photos">' + ph.map(function (p) { var u = MEDIA + p; return '<a href="' + E(u) + '" target="_blank" rel="noopener"><img src="' + E(u) + '" alt="Listing photo" loading="lazy"></a>'; }).join('') + '</div>';
  }
  async function viewChat(convId) {
    var c = await db.from('conversations').select('*').eq('id', convId).maybeSingle();
    var m = await db.from('messages').select('sender_id,body,created_at').eq('conversation_id', convId).order('created_at').limit(500);
    if (c.error || !c.data) { toast('Chat not found or no access', true); return; }
    var cv = c.data, who = function (id) { return id === cv.customer_id ? 'Customer · ' + staffName(id) : 'Provider · ' + staffName(id); };
    var rows = (m.data || []).map(function (x) { return '<div class="ops-cmsg ' + (x.sender_id === cv.provider_id ? 'p' : 'c') + '"><div class="m">' + E(who(x.sender_id)) + ' · ' + E(new Date(x.created_at).toLocaleString('en-MY')) + '</div>' + E(x.body) + '</div>'; }).join('') || '<div class="help">No messages.</div>';
    var pr = modal('<div class="modal-b"><h2>Reported chat</h2><p>' + (m.data || []).length + ' messages. Staff access to this chat is recorded in the activity log.</p><div class="ops-chat">' + rows + '</div></div><div class="modal-f"><button class="btn" data-cancel>Close</button>' +
      '<button class="btn" data-ops-openuser="' + E(cv.customer_id) + '">Open customer</button><button class="btn" data-ops-openuser="' + E(cv.provider_id) + '">Open provider</button></div>');
    try { await db.from('admin_actions').insert({ admin_id: S.me.id, action: 'view_chat', target_table: 'conversations', target_id: convId, details: {} }); } catch (e) {}
    var wrap = document.querySelector('#modal-root .modal-wrap');
    wrap.querySelectorAll('[data-ops-openuser]').forEach(function (b) { b.onclick = function () { wrap._done(null); openUser(b.getAttribute('data-ops-openuser')); }; });
    await pr;
  }

  /* ═════════════ 5. Notes + history in drawers ═════════════ */
  function redrawOpen() {
    var d = S.drawer; if (!d || !document.getElementById('drawer').classList.contains('on')) return;
    if (d.type === 'listing') openListing(d.id); else if (d.type === 'user') openUser(d.id); else if (d.type === 'kyc') openKyc(d.id);
  }
  function wrapDrawers() {
    var oL = openListing, oU = openUser, oK = openKyc;
    openListing = function (id) { var r = oL.apply(this, arguments); extendDrawer('listing', id); return r; };
    openUser = function (id) { var r = oU.apply(this, arguments); extendDrawer('user', id); return r; };
    openKyc = function (id) { var r = oK.apply(this, arguments); Promise.resolve(r).then(function () { extendDrawer('kyc', id); }); extendDrawer('kyc', id); return r; };
  }
  function extendDrawer(type, id) {
    var body = document.querySelector('#drawer .drawer-b'); if (!body) return;
    if (body.querySelector('#ops-extra[data-k="' + type + ':' + id + '"]')) return;
    var old = body.querySelector('#ops-extra'); if (old) old.remove();
    var claimType = type === 'listing' ? 'listing' : type === 'kyc' ? 'kyc' : null;
    var showClaim = claimType && ((type === 'listing' && (listingById(id) || {}).status === 'pending') || (type === 'kyc' && ((S.kyc || []).find(function (k) { return k.id === id; }) || {}).status === 'pending'));
    if (showClaim) body.insertAdjacentHTML('afterbegin', claimBar(claimType, id));
    if (type === 'listing' && !body.querySelector('.ops-photos')) { var cb2 = body.querySelector('.ops-claimbar'); if (cb2) cb2.insertAdjacentHTML('afterend', photoStrip(listingById(id))); else body.insertAdjacentHTML('afterbegin', photoStrip(listingById(id))); }
    body.insertAdjacentHTML('beforeend',
      '<div id="ops-extra" data-k="' + E(type + ':' + id) + '">' +
      '<div class="sect"><h3>' + ic('note') + ' Staff notes <span class="help" style="text-transform:none;letter-spacing:0;font-weight:500">— only staff can see these</span></h3>' +
      '<div id="ops-notes"><div class="help">Loading…</div></div>' +
      '<div class="ops-notebox"><label class="sr" for="ops-note-in">Add a note</label><textarea id="ops-note-in" maxlength="2000" placeholder="e.g. Called them on 3 Dec, they\'ll send a clearer IC photo."></textarea>' +
      '<button class="btn sm primary" data-ops-note="' + E(type) + '|' + E(id) + '">Add</button></div></div>' +
      '<div class="sect"><h3>' + ic('activity') + ' History</h3><div id="ops-tl"><div class="help">Loading…</div></div></div></div>');
    loadNotes(type, id); loadTimeline(type, id);
  }
  async function loadNotes(type, id) {
    var el = document.getElementById('ops-notes'); if (!el) return;
    var r = await db.from('admin_notes').select('*').eq('target_type', type).eq('target_id', String(id)).order('created_at', { ascending: false }).limit(100);
    el = document.getElementById('ops-notes'); if (!el) return;
    if (r.error) { el.innerHTML = '<div class="help">Notes unavailable: ' + E(r.error.message) + '</div>'; return; }
    el.innerHTML = (r.data || []).map(function (n) {
      var canDel = S.me && (n.author_id === S.me.id || isAdmin());
      return '<div class="ops-note">' + E(n.body) + '<div class="m"><span>' + E(staffName(n.author_id)) + ' · ' + E(ago(n.created_at)) + '</span>' + (canDel ? '<button data-ops-delnote="' + E(n.id) + '|' + E(type) + '|' + E(id) + '">Delete</button>' : '') + '</div></div>';
    }).join('') || '<div class="help" style="margin-bottom:8px">No notes yet.</div>';
  }
  async function addNote(type, id) {
    var inp = document.getElementById('ops-note-in'); var body = (inp && inp.value || '').trim();
    if (!body) { toast('Write a note first', true); return; }
    var r = await db.from('admin_notes').insert({ target_type: type, target_id: String(id), body: body, author_id: S.me.id });
    if (r.error) { toast(r.error.message, true); return; }
    inp.value = ''; toast('Note added'); loadNotes(type, id);
  }
  async function loadTimeline(type, id) {
    var ev = [];
    function push(at, text, tone) { if (at) ev.push({ at: at, text: text, tone: tone || '' }); }
    var actionLabel = function (a) { return (typeof ACTION_LABEL !== 'undefined' && ACTION_LABEL[a.action]) || String(a.action || '').replace(/_/g, ' '); };
    var toneOf = function (a) { return /reject|ban|suspend|delete|freeze|revoke/.test(a) ? 'r' : /approve|paid|payment|verify|unban|reactivate/.test(a) ? 'g' : 'b'; };
    var ids = [String(id)];
    if (type === 'user') {
      var p = profileById(id), u = (S.users || []).find(function (x) { return x.id === id; });
      push((u && u.created_at) || (p && p.created_at), 'Account created' + (p && p.role ? ' as ' + p.role : ''), 'a');
      if (u && u.last_sign_in_at) push(u.last_sign_in_at, 'Last signed in', '');
      (S.listings || []).filter(function (l) { return l.user_id === id; }).forEach(function (l) { ids.push(l.id); push(l.created_at, 'Posted listing “' + l.title + '”', 'a'); });
      (S.kyc || []).filter(function (k) { return k.user_id === id; }).forEach(function (k) { ids.push(k.id); push(k.created_at, 'Sent IC for checking', 'b'); if (k.reviewed_at) push(k.reviewed_at, 'IC ' + k.status + (k.reject_reason ? ' — ' + k.reject_reason : ''), k.status === 'approved' ? 'g' : 'r'); });
      (S.tickets || []).filter(function (t) { return t.user_id === id; }).forEach(function (t) { push(t.created_at, 'Support request: ' + t.subject, 'b'); });
      (S.contacts || []).filter(function (c) { return c.user_id === id; }).forEach(function (c) { push(c.created_at, 'Contacted a provider', ''); });
      var recv = (S.contacts || []).filter(function (c) { return c.provider_user_id === id; });
      if (recv.length) push(recv[0].created_at, recv.length + ' customer enquir' + (recv.length > 1 ? 'ies' : 'y') + ' received (latest)', 'g');
      if (p && p.current_period_end) push(p.current_period_end, 'Plan paid until this date', 'g');
    } else if (type === 'listing') {
      var l = listingById(id);
      if (l) { push(l.created_at, 'Listing posted', 'a'); if (l.updated_at && l.updated_at !== l.created_at) push(l.updated_at, 'Last edited (now ' + l.status + ')', ''); }
      (S.reports || []).filter(function (r) { return r.listing_id === id; }).forEach(function (r) { push(r.created_at, 'Reported: ' + (r.reason || ''), 'r'); });
      (S.contacts || []).filter(function (c) { return c.listing_id === id; }).forEach(function (c) { push(c.created_at, 'Customer enquiry' + (c.status && c.status !== 'new' ? ' (' + c.status + ')' : ''), 'g'); });
      (S.reviews || []).filter(function (r) { return r.listing_id === id; }).forEach(function (r) { push(r.created_at, 'Review: ' + r.rating + '★', 'g'); });
    } else if (type === 'kyc') {
      var k = (S.kyc || []).find(function (x) { return x.id === id; });
      if (k) { push(k.created_at, 'IC sent for checking (' + (k.provider_type === 'business' ? 'business' : 'individual') + ')', 'b'); if (k.reviewed_at) push(k.reviewed_at, 'Decision: ' + k.status, k.status === 'approved' ? 'g' : 'r'); if (k.images_purged_at) push(k.images_purged_at, 'IC photos deleted (privacy clean-up)', ''); ids.push(k.user_id); }
    }
    // Staff actions on any of these records
    try {
      var r = await db.from('admin_actions').select('*').in('target_id', ids.slice(0, 50)).order('created_at', { ascending: false }).limit(200);
      (r.data || []).forEach(function (a) { push(a.created_at, a.admin_id ? staffName(a.admin_id) + ' ' + actionLabel(a) : (actionLabel(a).charAt(0).toUpperCase() + actionLabel(a).slice(1)) + ' (automatic)' + (a.details && a.details.reason ? ' — “' + a.details.reason + '”' : ''), toneOf(a.action)); });
    } catch (e) {}
    ev.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    var el = document.getElementById('ops-tl'); if (!el) return;
    el.innerHTML = ev.length ? '<div class="ops-tl">' + ev.slice(0, 60).map(function (e) { return '<div class="ops-tl-i ' + e.tone + '"><div>' + E(e.text) + '</div><div class="m">' + E(fmtDate(e.at)) + ' · ' + E(ago(e.at)) + '</div></div>'; }).join('') + '</div>' : '<div class="help">Nothing recorded yet.</div>';
  }

  document.addEventListener('click', async function (e) {
    var t = e.target.closest('[data-ops-chat],[data-ops-claim],[data-ops-release],[data-ops-note],[data-ops-delnote],[data-ops-range],[data-ops-export],[data-ops-addstaff]');
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    var v;
    if ((v = t.getAttribute('data-ops-chat'))) { viewChat(v); }
    else if ((v = t.getAttribute('data-ops-claim'))) { var a = v.split('|'); claim(a[0], a[1]); }
    else if ((v = t.getAttribute('data-ops-release'))) { var b = v.split('|'); release(b[0], b[1]); }
    else if ((v = t.getAttribute('data-ops-note'))) { var c = v.split('|'); addNote(c[0], c[1]); }
    else if ((v = t.getAttribute('data-ops-delnote'))) {
      var d = v.split('|');
      if (!(await confirmBox({ title: 'Delete this note?', body: 'It will be removed for all staff.', cta: 'Delete', danger: true }))) return;
      var r = await db.from('admin_notes').delete().eq('id', d[0]); if (r.error) toast(r.error.message, true); else loadNotes(d[1], d[2]);
    }
    else if ((v = t.getAttribute('data-ops-range'))) { S.insRange = +v; render(); }
    else if (t.hasAttribute('data-ops-export')) exportInsights();
    else if (t.hasAttribute('data-ops-addstaff')) addStaff();
  }, true);

  /* ═════════════ 6. Insights ═════════════ */
  var DAY = 86400000;
  function inRange(iso, from, to) { var t = new Date(iso).getTime(); return t >= from && t < to; }
  function series(dates, days) {
    var start = new Date(); start.setHours(0, 0, 0, 0); var s0 = start.getTime() - (days - 1) * DAY;
    var b = new Array(days).fill(0);
    dates.forEach(function (iso) { var t = new Date(iso).getTime(); if (t >= s0) { var i = Math.floor((t - s0) / DAY); if (i >= 0 && i < days) b[i]++; } });
    return { start: s0, b: b };
  }
  function bars(sr, label) {
    var max = Math.max(1, Math.max.apply(null, sr.b)), tot = sr.b.reduce(function (a, b) { return a + b; }, 0);
    var step = Math.max(1, Math.ceil(sr.b.length / 60)), grouped = [];
    for (var i = 0; i < sr.b.length; i += step) grouped.push(sr.b.slice(i, i + step).reduce(function (a, b) { return a + b; }, 0));
    var gmax = Math.max(1, Math.max.apply(null, grouped));
    return '<div class="bars" role="img" aria-label="' + E(label + ': ' + tot) + '">' + grouped.map(function (v) { return '<div class="' + (v ? '' : 'zero') + '" style="height:' + (v ? Math.max(6, v / gmax * 100) : 2) + '%" title="' + v + '"></div>'; }).join('') + '</div>' +
      '<div class="bars-axis"><span>' + new Date(sr.start).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }) + '</span><span>Today</span></div>';
  }
  function kpi(label, val, prev, hint) {
    var d = '';
    if (prev != null && typeof val === 'number') {
      if (prev === 0 && val > 0) d = '<span class="ops-delta up">▲ from 0</span>';
      else if (prev > 0) { var pc = Math.round((val - prev) / prev * 100); d = '<span class="ops-delta ' + (pc >= 0 ? 'up' : 'down') + '">' + (pc >= 0 ? '▲' : '▼') + ' ' + Math.abs(pc) + '%</span>'; }
    }
    return '<div class="kpi"><div class="label">' + E(label) + '</div><div class="val">' + E(val) + d + '</div><div class="hint">' + E(hint || '') + '</div></div>';
  }
  function hlist(map, max) {
    var arr = Object.keys(map).map(function (k) { return [k, map[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, max || 8);
    var top = Math.max(1, arr.length ? arr[0][1] : 1);
    return arr.length ? arr.map(function (r) { return '<div class="ops-hbar"><span class="clip">' + E(r[0]) + '</span><span class="bar"><i style="width:' + (r[1] / top * 100) + '%"></i></span><span class="n">' + r[1] + '</span></div>'; }).join('') : '<div class="help">No data in this period.</div>';
  }
  function insightsData() {
    var days = S.insRange || 30, to = Date.now() + 1, from = to - days * DAY, pFrom = from - days * DAY;
    var users = (S.users && S.users.length) ? S.users : (S.profiles || []);
    var cnt = function (arr, f, a, b) { return arr.filter(function (x) { return x[f] && inRange(x[f], a, b); }).length; };
    var provs = (S.profiles || []).filter(function (p) { return p.role === 'provider'; });
    var enq = (S.contacts || []).filter(function (c) { return c.listing_id; });
    var enqR = enq.filter(function (c) { return inRange(c.created_at, from, to); });
    var responded = enqR.filter(function (c) { return c.responded_at || (c.status && c.status !== 'new'); }).length;
    var won = enqR.filter(function (c) { return c.status === 'won'; }).length;
    var paying = (S.profiles || []).filter(function (p) { return p.subscription_status === 'active' && !p.banned; }).length;
    var payments = (S.actions || []).filter(function (a) { return (a.action === 'mark_paid' || a.action === 'payment_received') && inRange(a.created_at, from, to); });
    var cat = {}, city = {};
    enqR.forEach(function (c) { var l = listingById(c.listing_id); if (l) { cat[l.category || 'Other'] = (cat[l.category || 'Other'] || 0) + 1; var ci = String(l.location || 'Unknown').split(',')[0].trim(); city[ci] = (city[ci] || 0) + 1; } });
    var supplyCat = {};
    (S.listings || []).filter(function (l) { return l.status === 'active'; }).forEach(function (l) { supplyCat[l.category || 'Other'] = (supplyCat[l.category || 'Other'] || 0) + 1; });
    var icApproved = {}; (S.kyc || []).forEach(function (k) { if (k.status === 'approved') icApproved[k.user_id] = 1; });
    var withLive = {}; (S.listings || []).forEach(function (l) { if (l.status === 'active') withLive[l.user_id] = 1; });
    var withEnq = {}; enq.forEach(function (c) { if (c.provider_user_id) withEnq[c.provider_user_id] = 1; });
    var payingIds = {}; (S.profiles || []).forEach(function (p) { if (p.subscription_status === 'active') payingIds[p.id] = 1; });
    var f1 = provs.filter(function (p) { return icApproved[p.id]; }), f2 = f1.filter(function (p) { return withLive[p.id]; }),
        f3 = f2.filter(function (p) { return withEnq[p.id]; }), f4 = f3.filter(function (p) { return payingIds[p.id]; });
    var funnel = [['Provider accounts', provs.length], ['IC approved', f1.length], ['…and listing live', f2.length], ['…and got an enquiry', f3.length], ['…and paying', f4.length]];
    return {
      days: days, from: from, to: to, pFrom: pFrom,
      newUsers: cnt(users, 'created_at', from, to), prevUsers: cnt(users, 'created_at', pFrom, from),
      newListings: cnt(S.listings || [], 'created_at', from, to), prevListings: cnt(S.listings || [], 'created_at', pFrom, from),
      enquiries: enqR.length, prevEnquiries: cnt(enq, 'created_at', pFrom, from),
      responseRate: enqR.length ? Math.round(responded / enqR.length * 100) : null, winRate: enqR.length ? Math.round(won / enqR.length * 100) : null,
      paying: paying, mrr: paying * (typeof PRICE_RM !== 'undefined' ? PRICE_RM : 30), payments: payments.length,
      usersSeries: series(users.map(function (u) { return u.created_at; }), days), enqSeries: series(enq.map(function (c) { return c.created_at; }), days),
      cat: cat, city: city, supplyCat: supplyCat, funnel: funnel,
      churned: (S.profiles || []).filter(function (p) { return (p.subscription_status === 'expired' || p.subscription_status === 'past_due') && p.current_period_end && inRange(p.current_period_end, from, to); }).length
    };
  }
  function pInsights() {
    var d = insightsData(), lbl = d.days === 7 ? '7 days' : d.days === 30 ? '30 days' : d.days === 90 ? '90 days' : '12 months';
    var gaps = Object.keys(d.cat).filter(function (c) { return (d.cat[c] || 0) >= 2 && (d.supplyCat[c] || 0) <= 1; });
    var top = d.funnel[0][1] || 1;
    return '<div class="toolbar"><div class="ops-range" role="tablist" aria-label="Period">' + [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '12 months']].map(function (r) { return '<button role="tab" aria-selected="' + (d.days === r[0]) + '" class="' + (d.days === r[0] ? 'on' : '') + '" data-ops-range="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div>' +
      '<span class="help">Compared with the ' + lbl + ' before</span><span class="spacer"></span><button class="btn" data-ops-export>' + ic('download') + 'Export CSV</button></div>' +
      '<div class="grid kpis" style="margin-bottom:16px">' +
      kpi('New accounts', d.newUsers, d.prevUsers, 'Customers + providers') +
      kpi('New listings', d.newListings, d.prevListings, 'Posted in period') +
      kpi('Customer enquiries', d.enquiries, d.prevEnquiries, 'WhatsApp, calls & messages') +
      kpi('Provider reply rate', d.responseRate == null ? '—' : d.responseRate + '%', null, 'Enquiries the provider answered') +
      kpi('Enquiry → job', d.winRate == null ? '—' : d.winRate + '%', null, 'Marked "won" by the provider') +
      kpi('Monthly revenue', 'RM' + d.mrr.toLocaleString('en-MY'), null, d.paying + ' paying · ' + d.churned + ' lapsed in period') +
      '</div>' +
      '<div class="grid two" style="margin-bottom:16px">' +
      '<div class="panel"><div class="panel-h"><h2>New accounts</h2><span class="sub">' + d.newUsers + ' in ' + lbl + '</span></div><div class="panel-b">' + bars(d.usersSeries, 'New accounts') + '</div></div>' +
      '<div class="panel"><div class="panel-h"><h2>Customer enquiries</h2><span class="sub">' + d.enquiries + ' in ' + lbl + '</span></div><div class="panel-b">' + bars(d.enqSeries, 'Enquiries') + '</div></div></div>' +
      '<div class="grid two" style="margin-bottom:16px">' +
      '<div class="panel"><div class="panel-h"><h2>Demand by category</h2><span class="sub">Enquiries in ' + lbl + '</span></div><div class="panel-b">' + hlist(d.cat) +
      (gaps.length ? '<div class="note" style="margin:12px 0 0"><strong>Supply gap:</strong> customers are asking for ' + E(gaps.join(', ')) + ' but there are 0–1 live listings. Worth recruiting providers there.</div>' : '') + '</div></div>' +
      '<div class="panel"><div class="panel-h"><h2>Demand by city</h2><span class="sub">Enquiries in ' + lbl + '</span></div><div class="panel-b">' + hlist(d.city) + '</div></div></div>' +
      '<div class="panel"><div class="panel-h"><h2>Provider funnel</h2><span class="sub">All time — where providers drop off</span></div><div class="panel-b"><div class="ops-funnel">' +
      d.funnel.map(function (f, i) { var pc = Math.round(f[1] / top * 100), step = i ? (d.funnel[i - 1][1] ? Math.round(f[1] / d.funnel[i - 1][1] * 100) : 0) : 100; return '<div class="row"><span>' + E(f[0]) + '</span><span class="bar"><i style="width:' + pc + '%"></i></span><span class="v">' + f[1] + '<span>' + (i ? step + '% of previous' : 'start') + '</span></span></div>'; }).join('') +
      '</div></div></div>';
  }
  function exportInsights() {
    var d = insightsData(), rows = [['date', 'new_accounts', 'enquiries']];
    for (var i = 0; i < d.usersSeries.b.length; i++) rows.push([new Date(d.usersSeries.start + i * DAY).toISOString().slice(0, 10), d.usersSeries.b[i], d.enqSeries.b[i]]);
    rows.push([]); rows.push(['category', 'enquiries']); Object.keys(d.cat).forEach(function (k) { rows.push([k, d.cat[k]]); });
    rows.push([]); rows.push(['city', 'enquiries']); Object.keys(d.city).forEach(function (k) { rows.push([k, d.city[k]]); });
    rows.push([]); rows.push(['funnel_step', 'providers']); d.funnel.forEach(function (f) { rows.push(f); });
    downloadCSV('servify-insights-' + d.days + 'd.csv', rows);
  }

  /* ═════════════ 7. Staff & permissions ═════════════ */
  var PERMS = [
    ['Review & approve listings', 1, 1], ['Handle reports', 1, 1], ['Read customer enquiries', 1, 1], ['Add staff notes & claim cases', 1, 1], ['See Insights', 1, 1],
    ['IC (MyKad) verification', 1, 0], ['Support inbox', 1, 0], ['Fraud flags', 1, 0], ['Billing — mark paid, extend trials', 1, 0],
    ['See user emails & ban accounts', 1, 0], ['Email announcements', 1, 0], ['Add or remove staff', 1, 0]
  ];
  function pStaff() {
    if (!isAdmin()) return '<div class="panel"><div class="empty">Only admins can manage staff.</div></div>';
    var staff = (S.users || []).filter(function (u) { return u.role === 'admin' || u.role === 'moderator'; });
    return '<div class="grid two">' +
      '<div class="panel"><div class="panel-h"><h2>Staff</h2><span class="sub">' + staff.length + ' people</span><span class="spacer"></span><button class="btn sm primary" data-ops-addstaff>' + ic('users') + 'Add staff</button></div>' +
      '<div class="table-wrap"><table><thead><tr><th>Person</th><th>Role</th><th>Last sign-in</th></tr></thead><tbody>' +
      staff.map(function (u) { return '<tr data-open-user="' + E(u.id) + '"><td><div class="primary-t">' + E(u.full_name || u.email) + (S.me && u.id === S.me.id ? ' <span class="badge b-grey plain">You</span>' : '') + '</div><div class="secondary-t">' + E(u.email) + '</div></td><td>' + roleBadge(u.role) + '</td><td class="help">' + E(ago(u.last_sign_in_at)) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="panel-b" style="border-top:1px solid var(--line-2)"><div class="help">Open a person to change their role. Every staff account must use 2-step verification to open this console, and is signed out after ' + IDLE_MIN + ' minutes of no activity.</div></div></div>' +
      '<div class="panel"><div class="panel-h"><h2>What each role can do</h2></div><div class="table-wrap"><table class="ops-perm"><thead><tr><th>Permission</th><th>Admin</th><th>Moderator</th></tr></thead><tbody>' +
      PERMS.map(function (p) { return '<tr><td>' + E(p[0]) + '</td><td>' + (p[1] ? '<span class="ops-yes">✓</span>' : '<span class="ops-no">—</span>') + '</td><td>' + (p[2] ? '<span class="ops-yes">✓</span>' : '<span class="ops-no">—</span>') + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="panel-b"><div class="help">These limits are enforced by the database, not just hidden in the screen — a moderator can\'t reach admin data even with technical tricks.</div></div></div></div>';
  }
  async function addStaff() {
    var pr = modal('<div class="modal-b"><h2>Add a staff member</h2><p>They need a Servify account first. Enter the email they signed up with. They join as a <strong>Moderator</strong> — you can make them an Admin from their profile afterwards.</p>' +
      '<div class="field"><label for="ops-staff-email">Email</label><input id="ops-staff-email" type="email" autocomplete="off" placeholder="name@example.com"></div></div>' +
      '<div class="modal-f"><button class="btn" data-cancel>Cancel</button><button class="btn primary" data-ok>Add as moderator</button></div>');
    var wrap = document.querySelector('#modal-root .modal-wrap'), inp = wrap.querySelector('#ops-staff-email');
    wrap.querySelector('[data-ok]').onclick = function () { wrap._done(inp.value.trim()); };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') wrap._done(inp.value.trim()); });
    var email = await pr;
    if (!email) return;
    var u = (S.users || []).find(function (x) { return (x.email || '').toLowerCase() === email.toLowerCase(); });
    if (!u) { toast('No account with that email. Ask them to sign up first.', true); return; }
    if (u.role === 'admin' || u.role === 'moderator') { toast('They are already staff.', true); return; }
    await act.setRole(u.id, 'moderator');
  }
})();
