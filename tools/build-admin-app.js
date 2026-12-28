// Builds /admin-app/index.html (the installable Servify Admin phone app) from admin.html.
// The app IS the full admin console, with a phone layout, bottom tabs, its own sign-in and notifications.
// Run after changing admin.html:   node tools/build-admin-app.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let h = fs.readFileSync(path.join(root, 'admin.html'), 'utf8').replace(/\r\n/g, '\n');

function swap(from, to) {
  if (!h.includes(from)) throw new Error('build-admin-app: anchor not found: ' + from.slice(0, 60));
  h = h.replace(from, to);
}

/* ---------- head ---------- */
swap('<meta name="viewport" content="width=device-width, initial-scale=1.0">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="theme-color" content="#ffffff">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="Servify Admin">');
swap('<title>Admin · Servify</title>', '<title>Servify Admin</title>');
swap('<link rel="icon" href="/favicon-32.png">', '<link rel="icon" href="/admin-app/icon-192.png">\n<link rel="manifest" href="/admin-app/manifest.webmanifest">\n<link rel="apple-touch-icon" href="/admin-app/icon-192.png">');

/* ---------- phone layout ---------- */
const CSS = `
/* ===== Servify Admin app (phone layout, clean & light) ===== */
.sv-tabs,.sv-logo,.sv-more{display:none}
@media (max-width:900px){
  :root{--bg:#f6f5f3;--radius:16px;--shadow:0 1px 2px rgba(28,13,5,.04),0 4px 14px rgba(28,13,5,.05)}
  body{background:var(--bg);overscroll-behavior-y:none}
  .sidebar{display:none!important}
  .topbar{background:#fff;color:var(--ink);border-bottom:1px solid var(--line-2);padding:calc(env(safe-area-inset-top) + 10px) 14px 10px;gap:10px;backdrop-filter:none}
  .topbar h1{color:var(--ink);font-family:'DM Sans',system-ui,sans-serif;font-weight:700;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:52vw}
  .topbar>div:not(.spacer){min-width:0}
  .topbar .sub,#synced,.ops-live,.btn.menu-btn{display:none!important}
  .sv-logo{display:block;width:30px;height:30px;border-radius:9px;flex:none}
  .topbar .btn,.ops-searchbtn{background:var(--grey-soft)!important;border:0!important;color:var(--ink)!important;height:38px;min-width:38px;width:38px;padding:0!important;justify-content:center;border-radius:12px!important}
  #refresh span,.ops-searchbtn span,.ops-searchbtn kbd{display:none}
  .content{padding:14px 14px calc(90px + env(safe-area-inset-bottom))}
  .panel,.kpi{border:0;border-radius:16px;box-shadow:var(--shadow)}
  .kpis{gap:10px}.kpi{padding:14px}.kpi .val{font-size:24px;margin-top:4px}.kpi .hint{font-size:11px}
  .panel-h{padding:14px 16px;flex-wrap:wrap;border-bottom-color:var(--line-2)}
  .panel-h h2{font-size:15px}
  /* long notes: two lines, tap to read more */
  .note{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer;border-radius:12px;background:#fff7ed;color:#7a4b12;position:relative;padding-right:28px}
  .note::after{content:'\\203A';position:absolute;right:12px;top:9px;font-size:16px;transform:rotate(90deg)}
  .note.open{display:block}.note.open::after{transform:rotate(-90deg)}
  .toolbar{gap:8px}
  .seg{max-width:100%;overflow-x:auto;scrollbar-width:none;background:transparent;border:0;padding:0;gap:6px}
  .seg::-webkit-scrollbar{display:none}
  .seg button{white-space:nowrap;padding:8px 14px;border-radius:999px;background:#fff;box-shadow:var(--shadow)}
  .seg button.on{background:var(--accent);color:#fff}
  .toolbar .search,.search{flex:1 1 100%;min-width:0}
  .search input{width:100%;height:44px;border-radius:12px;border:0;box-shadow:var(--shadow)}
  .btn{min-height:40px;border-radius:12px}
  .btn.primary{box-shadow:0 4px 12px rgba(232,82,26,.25)}
  /* tables become tidy cards */
  .table-wrap{overflow:visible}
  table thead{display:none}
  table,table tbody{display:block;width:100%}
  table tbody tr{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:14px 16px;border-bottom:1px solid var(--line-2)}
  table tbody tr:last-child{border-bottom:0}
  table td{display:block;padding:0;border:0;font-size:12.5px;color:var(--muted);max-width:100%}
  table td:first-child{flex:1 1 100%;font-size:14.5px;color:var(--ink)}
  table td.num{text-align:left;font-variant-numeric:tabular-nums}
  table td:has(.btn),table td:has(button),table td:has(select){flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-start}
  table td:empty{display:none}
  /* detail panel slides up from the bottom */
  .drawer{width:100vw;top:auto;height:calc(100vh - 40px - env(safe-area-inset-top));border-radius:22px 22px 0 0;transform:translateY(100%)}
  .drawer.on{transform:none}
  .drawer-h{padding:18px 16px 12px}.drawer-b{padding:16px}
  .drawer-f{padding:12px 16px calc(12px + env(safe-area-inset-bottom))}
  .drawer-f .btn{flex:1 1 auto;justify-content:center}
  .toasts{bottom:calc(84px + env(safe-area-inset-bottom))!important}
  /* bottom tabs */
  .sv-tabs{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:30;background:rgba(255,255,255,.97);backdrop-filter:blur(12px);border-top:1px solid var(--line-2);padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
  .sv-tabs a{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:4px 0;font-size:10.5px;font-weight:600;color:#9a8a7d;text-decoration:none;position:relative}
  .sv-tabs a svg.i{width:23px;height:23px;stroke-width:1.8}
  .sv-tabs a.on{color:var(--accent)}
  .sv-tabs a.on svg.i{stroke-width:2.3}
  .sv-tabs b{position:absolute;top:-1px;left:calc(50% + 6px);background:var(--accent);color:#fff;font-size:10px;line-height:16px;min-width:16px;padding:0 4px;border-radius:9px;text-align:center}
  /* More = grid of tiles */
  .sv-more{position:fixed;inset:0;z-index:60;background:var(--bg);overflow-y:auto;padding:calc(env(safe-area-inset-top) + 14px) 14px calc(24px + env(safe-area-inset-bottom))}
  .sv-more.on{display:block}
  .sv-more-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
  .sv-more-h h2{font-size:22px;font-weight:800}
  .sv-more-h button{width:38px;height:38px;border-radius:12px;background:#fff;box-shadow:var(--shadow);display:grid;place-items:center}
  .sv-grp{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;margin:16px 4px 8px}
  .sv-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  .sv-tile{background:#fff;border-radius:16px;box-shadow:var(--shadow);padding:14px 8px 12px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;font-size:12px;font-weight:600;color:var(--ink);text-decoration:none;position:relative;min-height:88px}
  .sv-tile .ic{width:40px;height:40px;border-radius:12px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center}
  .sv-tile .ic svg.i{width:20px;height:20px}
  .sv-tile b{position:absolute;top:8px;right:8px;background:var(--accent);color:#fff;font-size:10px;line-height:16px;min-width:16px;padding:0 4px;border-radius:9px}
  .sv-me{background:#fff;border-radius:16px;box-shadow:var(--shadow);padding:14px 16px;margin-top:18px;display:flex;align-items:center;gap:10px}
  .sv-me .em{font-weight:700;font-size:13.5px;overflow:hidden;text-overflow:ellipsis}.sv-me .rl{color:var(--muted);font-size:12px}
  .sv-me .btn{margin-left:auto}
  /* Home */
  .sv-hi{font-size:22px;font-weight:800;margin:2px 2px 2px}.sv-hi-s{color:var(--muted);font-size:13px;margin:0 2px 14px}
  .sv-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
  .sv-stat{background:#fff;border-radius:16px;box-shadow:var(--shadow);padding:14px 12px;text-decoration:none;color:var(--ink)}
  .sv-stat .n{font-size:26px;font-weight:800;line-height:1.1}.sv-stat .l{color:var(--muted);font-size:12px;font-weight:600;margin-top:2px}
  .sv-stat.hot{background:var(--accent);color:#fff}.sv-stat.hot .l{color:rgba(255,255,255,.85)}
  .sv-card{background:#fff;border-radius:16px;box-shadow:var(--shadow);margin-bottom:14px;overflow:hidden}
  .sv-card h3{font-size:15px;padding:14px 16px 6px}
  .sv-row{display:flex;align-items:center;gap:12px;padding:12px 16px;text-decoration:none;color:var(--ink);border-top:1px solid var(--line-2)}
  .sv-row:first-of-type{border-top:0}
  .sv-row .dot{width:10px;height:10px;border-radius:50%;flex:none}
  .sv-row .t{font-weight:600;font-size:14px}.sv-row .d{color:var(--muted);font-size:12px}
  .sv-row .go{margin-left:auto;color:var(--faint)}
  .sv-mini{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:14px}
  .sv-mini div{background:#fff;border-radius:16px;box-shadow:var(--shadow);padding:12px 14px}
  .sv-mini b{display:block;font-size:20px}.sv-mini span{color:var(--muted);font-size:12px}
  .sv-done{text-align:center;padding:18px 16px 20px;color:var(--muted);font-size:13.5px}
}
.sv-push{display:flex;align-items:center;gap:12px;background:var(--panel);border-radius:16px;padding:12px 14px;margin-bottom:14px;box-shadow:var(--shadow)}
.sv-push .ico{width:36px;height:36px;border-radius:10px;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;flex:none}
.sv-push .t{font-weight:700;font-size:13.5px}.sv-push .d{color:var(--muted);font-size:12px}
.sv-push .btn{margin-left:auto;flex:none}
.sv-push.on{display:none}
.sv-login{max-width:360px;margin:0 auto;padding:calc(env(safe-area-inset-top) + 40px) 20px 40px;text-align:center}
.sv-login img{width:72px;height:72px;border-radius:18px;margin-bottom:14px}
.sv-login h1{font-family:Syne;font-size:22px;margin-bottom:4px}
.sv-login p{color:var(--muted);margin-bottom:20px}
.sv-login .in{display:block;width:100%;height:46px;border:1px solid var(--line);border-radius:12px;padding:0 14px;margin-bottom:10px;background:#fff;font-size:15px}
.sv-login .in:focus{outline:2px solid var(--accent);border-color:transparent}
.sv-login .wide{width:100%;height:46px;justify-content:center;font-size:15px}
.sv-login .or{color:var(--muted);font-size:12.5px;margin:14px 0}
.sv-login .err{color:var(--red);font-size:13px;min-height:18px;margin:4px 0 8px}
.sv-login .fp{display:block;text-align:right;color:var(--accent);font-size:13px;font-weight:600;margin:-2px 0 10px;text-decoration:none}
`;
swap(':focus-visible{outline:3px solid #c2410c !important;outline-offset:2px}\n</style>',
  ':focus-visible{outline:3px solid #c2410c !important;outline-offset:2px}\n' + CSS + '</style>');

/* ---------- body ---------- */
swap('<header class="topbar">\n      <button class="btn icon menu-btn" id="menu-btn" aria-label="Open menu"><svg class="i"><use href="#i-menu"/></svg></button>',
  '<header class="topbar">\n      <button class="btn icon menu-btn" id="menu-btn" aria-label="Open menu"><svg class="i"><use href="#i-menu"/></svg></button>\n      <img class="sv-logo" src="/admin-app/icon-192.png" alt="">');
swap('<div class="scrim" id="scrim"></div>',
  '<div class="sv-more" id="sv-more" role="dialog" aria-label="All sections"></div>\n<nav class="sv-tabs hidden" id="sv-tabs" aria-label="Sections"></nav>\n<div class="scrim" id="scrim"></div>');

/* sign-in inside the app instead of sending you to the website */
const PRE = `<script>
window.SV_SIGNIN = '/admin-app/';
if (/^#(todo|kyc)$/.test(location.hash)) history.replaceState(null, '', location.hash === '#kyc' ? '#ic' : '#queue');
function svLogin(msg) {
  const G = '<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.4-.4-3.5z"/></svg>';
  const g = document.getElementById('gate');
  g.classList.remove('hidden');
  g.style.display = 'block';
  g.innerHTML = '<form class="sv-login" id="sv-lf"><img src="/admin-app/icon-192.png" alt=""><h1>Servify Admin</h1><p>Sign in with your admin account.</p>'
    + '<button type="button" class="btn wide" id="sv-gg">' + G + ' Continue with Google</button><div class="or">or with email</div>'
    + '<input class="in" id="sv-em" type="email" autocomplete="username" placeholder="Email" required>'
    + '<input class="in" id="sv-pw" type="password" autocomplete="current-password" placeholder="Password" required>'
    + '<a href="#" class="fp" id="sv-fp">Forgot password?</a><div class="err" id="sv-err"></div>'
    + '<button class="btn primary wide" id="sv-go">Sign in</button></form>';
  const err = document.getElementById('sv-err'); err.textContent = msg || '';
  document.getElementById('sv-gg').onclick = () => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/auth-callback.html?next=admin' } });
  document.getElementById('sv-fp').onclick = async (e) => {
    e.preventDefault(); const em = document.getElementById('sv-em').value.trim();
    if (!em) { err.textContent = 'Type your email first, then tap Forgot password.'; return; }
    const { error } = await db.auth.resetPasswordForEmail(em, { redirectTo: location.origin + '/auth-callback.html' });
    err.textContent = error ? error.message : 'Check your email for a link to set a new password.';
  };
  document.getElementById('sv-lf').onsubmit = async (e) => {
    e.preventDefault(); const go = document.getElementById('sv-go'); go.disabled = true; err.textContent = '';
    const { error } = await db.auth.signInWithPassword({ email: document.getElementById('sv-em').value.trim(), password: document.getElementById('sv-pw').value });
    if (error) { err.textContent = error.message === 'Invalid login credentials' ? 'Wrong email or password. If you normally use Google, tap Continue with Google.' : error.message; go.disabled = false; return; }
    location.reload();
  };
}
</script>
`;
swap('<script src="/admin-ops.js"></script>', PRE + '<script src="/admin-ops.js"></script>');
swap("if (!session) { gate('Sign in required', 'Sign in with your Servify admin account to continue.', '<a class=\"btn primary\" href=\"/index.html\">Go to sign in</a>'); return; }",
  'if (!session) { svLogin(); return; }');
swap(`gate('No access', "This account doesn't have admin access.", '<a class="btn" href="/dashboard.html">Back to dashboard</a>'); return;`,
  `await db.auth.signOut(); svLogin("This account doesn't have admin access."); return;`);
swap("await db.auth.signOut(); location.href = '/index.html'; });", "await db.auth.signOut(); location.href = '/admin-app/'; });");

/* ---------- tabs, badges, notifications ---------- */
const POST = `<script>
(function () {
  const TABS = [['overview', 'Home', 'overview'], ['queue', 'Review', 'queue'], ['invites', 'Invites', 'megaphone'], ['ic', 'IC checks', 'shield'], ['more', 'More', 'menu']];
  const VAPID = 'BBccYA5Qod-OWSgRdKSAk9R_atW0c-O5UA9ufE9B8c4VDdUn_ndjogknctVDbgB0ph2W7rVrHRJ2mC2OZ_7ejN4';
  const pageOk = (id) => PAGES.some((p) => p.id === id && (!p.adminOnly || isAdmin()));
  const cnt = (id) => { const p = PAGES.find((x) => x.id === id); try { return p && p.count && !p.quiet ? p.count() : 0; } catch (e) { return 0; } };
  const phone = () => matchMedia('(max-width:900px)').matches;
  const GROUPS = [['Today', ['overview', 'queue', 'ic', 'invites', 'tickets', 'reports']], ['Grow', ['leads', 'enquiries', 'insights', 'announce']], ['Manage', ['listings', 'providers', 'users', 'flags']], ['Settings', ['assistant', 'staff', 'activity']]];
  const ICON = { overview: 'overview', queue: 'queue', ic: 'shield', invites: 'megaphone', tickets: 'mail', reports: 'flag', leads: 'search', enquiries: 'mail', insights: 'chart', announce: 'megaphone', listings: 'list', providers: 'store', users: 'users', flags: 'ban', assistant: 'activity', staff: 'key', activity: 'clock' };
  const SHORT = { overview: 'Home', queue: 'Review', ic: 'IC checks', invites: "Today's invites", tickets: 'Support', reports: 'Reports', leads: 'Lead Engine', enquiries: 'Enquiries', insights: 'Insights', announce: 'Announce', listings: 'Listings', providers: 'Providers', users: 'Users', flags: 'Fraud flags', assistant: 'Assistant', staff: 'Staff', activity: 'Activity log' };
  const badge = (n) => n ? '<b>' + (n > 99 ? '99+' : n) + '</b>' : '';
  function tabs() {
    const el = document.getElementById('sv-tabs'); el.classList.remove('hidden');
    const main = TABS.filter((t) => t[0] !== 'more' && pageOk(t[0]));
    const inMain = main.some((t) => t[0] === S.page);
    const rest = ['tickets', 'reports'].reduce((a, id) => a + (pageOk(id) ? cnt(id) : 0), 0);
    el.innerHTML = main.concat([TABS[4]]).map(([id, label, ic]) => {
      const n = id === 'more' ? rest : cnt(id), on = id === 'more' ? !inMain : S.page === id;
      return '<a href="#' + (id === 'more' ? '' : id) + '" data-t="' + id + '" class="' + (on ? 'on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(ic) + '<span>' + label + '</span>' + badge(n) + '</a>';
    }).join('');
    const total = ['queue', 'ic', 'tickets', 'reports'].reduce((a, id) => a + (pageOk(id) ? cnt(id) : 0), 0);
    try { if (navigator.setAppBadge) total ? navigator.setAppBadge(total) : navigator.clearAppBadge(); } catch (e) {}
  }
  function openMore() {
    const m = document.getElementById('sv-more');
    const tile = (id) => pageOk(id) ? '<a class="sv-tile" href="#' + id + '"><span class="ic">' + icon(ICON[id] || 'list') + '</span>' + SHORT[id] + badge(cnt(id)) + '</a>' : '';
    m.innerHTML = '<div class="sv-more-h"><h2>All sections</h2><button id="sv-more-x" aria-label="Close">' + icon('x') + '</button></div>'
      + GROUPS.map(([g, ids]) => { const t = ids.map(tile).join(''); return t ? '<div class="sv-grp">' + g + '</div><div class="sv-grid">' + t + '</div>' : ''; }).join('')
      + '<div class="sv-me"><div style="min-width:0"><div class="em">' + esc((S.me && S.me.email) || '') + '</div><div class="rl">' + esc(S.role || '') + '</div></div><a class="btn" href="/admin.html">Desktop</a><button class="btn" id="sv-so">Sign out</button></div>';
    m.classList.add('on');
    document.getElementById('sv-more-x').onclick = () => m.classList.remove('on');
    document.getElementById('sv-so').onclick = async () => { await db.auth.signOut(); location.href = '/admin-app/'; };
    m.querySelectorAll('a.sv-tile').forEach((a) => a.addEventListener('click', () => m.classList.remove('on')));
  }
  document.getElementById('sv-tabs').addEventListener('click', (e) => {
    const a = e.target.closest('a[data-t="more"]'); if (!a) return;
    e.preventDefault(); openMore();
  });
  document.querySelector('.sv-logo').addEventListener('click', openMore);
  document.addEventListener('click', (e) => { const n = e.target.closest('.note'); if (n && !e.target.closest('a,button')) n.classList.toggle('open'); });
  window.addEventListener('hashchange', () => document.getElementById('sv-more').classList.remove('on'));

  function home() {
    const v = document.getElementById('view'); if (!v) return;
    document.getElementById('page-title').textContent = 'Servify Admin';
    const h = +new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kuala_Lumpur' });
    const hi = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const prof = (S.profiles || []).find((p) => S.me && p.id === S.me.id);
    const first = ((prof && prof.full_name) || '').split(' ')[0];
    const inv = typeof todayInvites === 'function' ? todayInvites().filter((x) => !invSent(x)).length : 0;
    const pend = pending().length, kyc = (S.kyc || []).filter((k) => k.status === 'pending').length;
    const rep = (S.reports || []).filter((r) => r.status === 'open').length, tix = (S.tickets || []).filter((t) => t.status === 'open').length;
    const enq = (S.contacts || []).filter((c) => c.status === 'new' && !c.listing_id).length, fl = (S.flags || []).length;
    const stat = (href, n, l) => '<a class="sv-stat ' + (n ? 'hot' : '') + '" href="#' + href + '"><div class="n">' + n + '</div><div class="l">' + l + '</div></a>';
    const rows = [];
    const row = (href, c, t, d) => rows.push('<a class="sv-row" href="#' + href + '"><span class="dot" style="background:' + c + '"></span><div><div class="t">' + t + '</div><div class="d">' + d + '</div></div><span class="go">' + icon('chev') + '</span></a>');
    if (kyc) row('ic', 'var(--accent)', kyc + ' IC check' + (kyc > 1 ? 's' : '') + ' waiting', 'Providers can&rsquo;t go live until you approve');
    if (pend) row('queue', 'var(--accent)', pend + ' listing' + (pend > 1 ? 's' : '') + ' to review', 'Oldest ' + ago(pending()[0].created_at));
    if (tix) row('tickets', 'var(--blue)', tix + ' support request' + (tix > 1 ? 's' : ''), 'Customers and providers need help');
    if (rep) row('reports', 'var(--red)', rep + ' open report' + (rep > 1 ? 's' : ''), 'A listing was flagged');
    if (inv) row('invites', 'var(--green)', inv + ' business' + (inv > 1 ? 'es' : '') + ' to invite', 'About 2 minutes on WhatsApp');
    if (enq) row('enquiries', 'var(--blue)', enq + ' new enquir' + (enq > 1 ? 'ies' : 'y'), 'From the contact form');
    if (fl) row('flags', 'var(--amber)', fl + ' fraud flag' + (fl > 1 ? 's' : ''), 'Accounts sharing a phone, SSM or MyKad');
    const live = (S.listings || []).filter((l) => l.status === 'active').length;
    const provs = providerProfiles().length, leads = (S.leads || []).length;
    const wk = Date.now() - 7 * 864e5, newAcc = ((S.users && S.users.length ? S.users : S.profiles) || []).filter((u) => new Date(u.created_at).getTime() > wk).length;
    v.innerHTML = '<div class="sv-hi">' + hi + (first ? ', ' + esc(first) : '') + '</div><div class="sv-hi-s">' + (rows.length ? rows.length + ' thing' + (rows.length > 1 ? 's' : '') + ' need you today' : 'Nothing needs you right now') + '</div>'
      + '<div class="sv-stats">' + stat('invites', inv, 'Invites') + stat('queue', pend, 'Review') + stat('ic', kyc, 'IC checks') + '</div>'
      + '<div class="sv-card"><h3>Needs you</h3>' + (rows.length ? rows.join('') : '<div class="sv-done">You&rsquo;re all caught up</div>') + '</div>'
      + '<div class="sv-mini"><div><b>' + live + '</b><span>Live listings</span></div><div><b>' + provs + '</b><span>Providers</span></div><div><b>' + newAcc + '</b><span>New accounts (7 days)</span></div><div><b>' + leads + '</b><span>Leads found</span></div></div>';
  }

  function b64(s) { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); }
  function pushCard() {
    if (S.page !== 'overview' || !('PushManager' in window) || !('serviceWorker' in navigator) || !window.Notification) return;
    const v = document.getElementById('view'); if (!v || v.querySelector('.sv-push')) return;
    const perm = Notification.permission, on = perm === 'granted' && localStorage.getItem('sv_push_ok');
    const bell = '<svg class="i" viewBox="0 0 24 24" style="width:18px;height:18px"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
    v.insertAdjacentHTML('afterbegin', '<div class="sv-push ' + (on ? 'on' : '') + '"><div class="ico">' + bell + '</div><div><div class="t">' + (on ? 'Notifications are on' : perm === 'denied' ? 'Notifications are blocked' : 'Turn on notifications') + '</div><div class="d">'
      + (on ? 'You\\'ll get an alert for new IC checks and listings.' : perm === 'denied' ? 'Allow notifications for servifymy.com in your phone settings.' : 'Get an alert when someone sends an IC check or a listing.') + '</div></div>'
      + (on ? '<button class="btn" id="sv-ptest">Test</button>' : perm === 'denied' ? '' : '<button class="btn primary" id="sv-pon">Turn on</button>') + '</div>');
    const pon = document.getElementById('sv-pon'); if (pon) pon.onclick = enablePush;
    const pt = document.getElementById('sv-ptest'); if (pt) pt.onclick = testPush;
  }
  async function enablePush() {
    try {
      const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Notifications were not allowed', true); return render(); }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) });
      const j = sub.toJSON();
      const { error } = await db.from('admin_push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
      if (error) throw error;
      localStorage.setItem('sv_push_ok', '1'); toast('Notifications are on'); render();
    } catch (e) { toast('Could not turn on notifications: ' + (e.message || e), true); }
  }
  async function testPush() {
    const { data, error } = await db.functions.invoke('ops-worker', { body: { action: 'push_test' } });
    toast(!error && data && data.pushed ? 'Test sent - check your notifications' : 'Test failed: ' + ((data && data.error) || (error && error.message) || 'no phones registered'), !(data && data.pushed));
  }

  const _renderNav = renderNav;
  renderNav = function () { _renderNav.apply(this, arguments); tabs(); };
  const wrapRender = () => { const prev = render; render = function () { const r = prev.apply(this, arguments); if (S.page === 'overview' && phone()) home(); pushCard(); return r; }; };
  wrapRender();
  window.svAfterOps = () => { wrapRender(); render(); };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/admin-app/sw.js', { scope: '/admin-app/' }).catch(() => {});
})();
</script>
`;
swap('</body>\n</html>', POST + '</body>\n</html>');

/* admin-ops.js swaps render() again when it starts, so wrap after it too */
swap("if (window.adminOpsStart) window.adminOpsStart();", "if (window.adminOpsStart) window.adminOpsStart();\n  if (window.svAfterOps) window.svAfterOps();");

h = '<!-- Built from admin.html by tools/build-admin-app.js - do not edit this file, edit admin.html and run the script. -->\n' + h;
fs.mkdirSync(path.join(root, 'admin-app'), { recursive: true });
fs.writeFileSync(path.join(root, 'admin-app', 'index.html'), h);
console.log('admin-app/index.html built (' + h.length + ' bytes)');
