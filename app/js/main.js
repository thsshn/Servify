import { db, S, $, render, route, go, back, toast, setLang, t, isNative, currentPath, friendlyError } from './core.js';
import * as browse from './browse.js';
import * as chat from './chat.js';
import * as account from './account.js';
import * as provider from './provider.js';
import * as auth from './auth.js';

/* icons (single sprite) */
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  more: '<circle cx="12" cy="5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="19" r="1.3"/>',
  flag: '<path d="M4 22V4a1 1 0 0 1 1-1h12l-2 4 2 4H5"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>',
  wa: '<path d="M3 21l1.7-5A8.6 8.6 0 1 1 8 19.4Z"/><path d="M9 9.5c.3 1.6 2 4 4.4 5l1.4-1.3 2 1-.5 1.5c-3.6.6-7.8-3.4-8-7l1.5-.6 1 2Z"/>',
  send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M9.9 4.2A10 10 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="m2 2 20 20"/><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"/><path d="M5 13v8h14v-8"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6Z"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z"/><circle cx="12" cy="13" r="4"/>',
  block: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  pause: '<path d="M10 4H6v16h4zM18 4h-4v16h4z"/>',
  play: '<path d="m6 3 14 9-14 9Z"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
};
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(P).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}</svg>`);

/* routes */
route('/', browse.home);
route('/explore', browse.explore);
route('/listing/:id', browse.listing);
route('/provider/:id', browse.providerPage);
route('/saved', browse.saved, { auth: true });
route('/welcome', auth.welcome);
route('/auth', auth.authScreen);
route('/reset-password', auth.resetPassword);
// In-app chat is retired: customers and providers talk on WhatsApp. Old links go Home.
route('/chats', () => go('/', true));
route('/chat/:id', () => go('/', true));
route('/notifications', chat.notifications, { auth: true });
route('/me', account.me);
route('/me/edit', account.editProfile, { auth: true });
route('/settings', account.settings, { auth: true });
route('/help', account.help, { auth: true });
route('/help/new', account.newTicket, { auth: true });
route('/safety', account.safety);
route('/about', account.about);
route('/blocked', account.blocked, { auth: true });
route('/enquiries', account.myEnquiries, { auth: true });
route('/become-provider', provider.becomeProvider);
route('/my-listings', provider.myListings, { auth: true });
route('/listing-edit/:id', provider.editListing, { auth: true });
route('/leads', provider.leads, { auth: true });
route('/business', provider.business, { auth: true });
route('/plan', provider.plan, { auth: true });
route('/verify', provider.verify, { auth: true });

/* global clicks */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-back]'); if (b) { e.preventDefault(); back(b.dataset.back || '/'); return; }
  if (e.target.closest('[data-reload]')) { e.preventDefault(); render(); return; }
  // In-app links go through the router so the back button knows the screen history
  const a = e.target.closest('a[href^="#/"]');
  if (a && !a.target && !e.defaultPrevented && !e.metaKey && !e.ctrlKey) { e.preventDefault(); const to = a.getAttribute('href').slice(1); if ('#' + to !== location.hash) go(to); return; }
  const ext = e.target.closest('a[target=_blank]');
  if (ext && isNative) { e.preventDefault(); location.href = ext.href; }
});
window.addEventListener('popstate', () => { S.depth = Math.max(0, (S.depth || 0) - 1); render(); });

/* Android back button (native app): close an open sheet → previous screen → Home → exit only from Home */
const CapApp = isNative && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
if (CapApp) {
  // Google sign-in returns to the app through com.servifymy.app://login?code=…
  CapApp.addListener('appUrlOpen', async ({ url }) => {
    if (!url || !url.startsWith('com.servifymy.app://login')) return;
    const u = new URL(url.replace('com.servifymy.app://', 'https://x/'));
    const err = u.searchParams.get('error_description') || new URLSearchParams(u.hash.slice(1)).get('error_description');
    if (err) { toast(friendlyError({ message: err }), true); go('/auth', true); return; }
    const code = u.searchParams.get('code');
    if (!code) return;
    const { data, error } = await db.auth.exchangeCodeForSession(code);
    if (error) { toast(friendlyError(error), true); go('/auth', true); return; }
    S.user = data.user; await loadMe(); startRealtime(); refreshBadges(); toast(t('Signed in')); go('/', true);
  });
  CapApp.addListener('backButton', () => {
    const open = document.querySelectorAll('#sheet-root .sheet-wrap');
    if (open.length) { const w = open[open.length - 1]; w._close && w._close(null); return; }
    const path = currentPath();
    if (path === '/' || path === '/welcome') { CapApp.exitApp(); return; }
    if ((S.depth || 0) > 0) history.back(); else go('/', true);
  });
}
window.addEventListener('hashchange', () => {});

/* offline banner */
function net() {
  let el = document.getElementById('offline');
  if (navigator.onLine) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'offline'; el.className = 'offline'; document.body.appendChild(el); }
  el.textContent = t('You’re offline');
}
window.addEventListener('online', net); window.addEventListener('offline', net);

/* badges */
export async function refreshBadges() {
  if (!S.user) { S.unreadChats = 0; S.unreadNotifs = 0; return; }
  try {
    const [c, n] = await Promise.all([
      db.rpc('my_conversations'),
      db.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
    ]);
    S.unreadChats = (c.data || []).reduce((a, x) => a + (x.unread || 0), 0);
    S.unreadNotifs = n.count || 0;
    document.querySelectorAll('[data-badge=chats]').forEach((el) => { el.textContent = S.unreadChats; el.hidden = !S.unreadChats; });
    document.querySelectorAll('[data-badge=notifs]').forEach((el) => { el.textContent = S.unreadNotifs; el.hidden = !S.unreadNotifs; });
    const tabDot = document.querySelector('.tabs a[href="#/chats"] .dot');
    if (tabDot) { tabDot.textContent = S.unreadChats; tabDot.hidden = !S.unreadChats; }
    else if (S.unreadChats) { const a = document.querySelector('.tabs a[href="#/chats"]'); if (a) a.insertAdjacentHTML('beforeend', `<span class="dot">${S.unreadChats}</span>`); }
  } catch (e) {}
}
window.__refreshBadges = refreshBadges;

let rt = null;
function startRealtime() {
  if (rt) { db.removeChannel(rt); rt = null; }
  if (!S.user) return;
  rt = db.channel('me-' + S.user.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + S.user.id }, (p) => {
      refreshBadges();
      const n = p.new;
      if (n && n.type === 'message' && location.hash === '#' + n.link) return;
      if (n && document.visibilityState === 'visible') { toast(t(n.title)); try { if (navigator.vibrate) navigator.vibrate([70, 50, 70]); } catch (e) { /* no vibration on this device */ } }
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + S.user.id }, () => refreshBadges())
    .subscribe();
}

async function loadMe() {
  if (!S.user) { S.profile = null; S.provider = null; S.saved = new Set(); S.blocked = new Set(); return; }
  const [p, pr, blk, kvr] = await Promise.all([
    db.from('profiles').select('id,role,full_name,phone,location,banned,language,saved_listings,notif_prefs,subscription_status,trial_started_at,first_live_at,current_period_end,created_at,phone_verified_at').eq('id', S.user.id).maybeSingle(),
    db.from('providers').select('*').eq('id', S.user.id).maybeSingle(),
    db.from('user_blocks').select('blocked_id').then((r) => r, () => ({ data: [] })),
    db.from('provider_verifications').select('status').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(1).then((r) => r, () => ({ data: [] })),
  ]);
  S.profile = p.data || null; S.provider = pr.data || null;
  S.saved = new Set((S.profile && S.profile.saved_listings) || []);
  S.blocked = new Set(((blk && blk.data) || []).map((b) => b.blocked_id));
  S.kyc = null;
  if (S.profile && S.profile.role === 'provider') {
    const kv = kvr && kvr.data;
    S.kyc = (kv && kv[0] && kv[0].status) || 'none';
  }
  // Provider sign-up details are kept in the account metadata until the first sign-in, then saved to the profile.
  const md = S.user.user_metadata || {};
  if (S.profile && S.profile.role === 'provider' && !S.provider && md.business_name) {
    const row = { id: S.user.id, business_name: String(md.business_name).slice(0, 80), phone: md.phone ? String(md.phone).slice(0, 16) : null, category: md.category || null, city: md.location || null, location: md.location || null };
    const { data: np } = await db.from('providers').upsert(row).select('*').maybeSingle();
    S.provider = np || null;
    const up = {}; if (!S.profile.phone && row.phone) up.phone = row.phone; if (!S.profile.location && row.location) up.location = row.location;
    if (Object.keys(up).length) { await db.from('profiles').update(up).eq('id', S.user.id); Object.assign(S.profile, up); }
  }
  if (S.profile && S.profile.banned) { await db.auth.signOut(); toast(t('This account has been suspended. Contact support@servifymy.com.'), true); }
  if (S.profile && S.profile.language && S.profile.language !== S.lang && ['en', 'ms'].includes(S.profile.language)) { S.lang = S.profile.language; localStorage.setItem('servify_lang', S.lang); }
  try { if (S.user) localStorage.setItem('sv_me_' + S.user.id, JSON.stringify({ profile: S.profile, provider: S.provider, kyc: S.kyc, blocked: [...(S.blocked || [])] })); } catch (e) {}
}
window.__loadMe = loadMe;

/* boot */
(async function boot() {
  document.documentElement.lang = S.lang === 'ms' ? 'ms' : 'en';
  net();
  import('./core.js').then((m) => m.loadCustomCats());
  // Supabase puts auth errors in the URL (e.g. expired link)
  const qs = new URLSearchParams(location.search);
  if (qs.get('error_description')) setTimeout(() => toast(friendlyError({ message: qs.get('error_description') }), true), 400);
  const { data: { session } } = await db.auth.getSession();
  S.user = session ? session.user : null;
  let meCache = null; try { meCache = S.user && JSON.parse(localStorage.getItem('sv_me_' + S.user.id) || 'null'); } catch (e) {}
  if (meCache && meCache.profile) {
    // Show the app straight away from this phone's last copy, then refresh quietly
    S.profile = meCache.profile; S.provider = meCache.provider; S.kyc = meCache.kyc;
    S.saved = new Set((meCache.profile && meCache.profile.saved_listings) || []); S.blocked = new Set(meCache.blocked || []);
    const before = JSON.stringify(meCache);
    loadMe().then(() => { let now = ''; try { now = localStorage.getItem('sv_me_' + S.user.id) || ''; } catch (e) {} if (now && now !== before) render(); }).catch(() => {});
  } else await loadMe();
  let firstEvent = true;
  db.auth.onAuthStateChange(async (ev, sess) => {
    if (firstEvent && ev === 'INITIAL_SESSION') { firstEvent = false; return; }
    const was = S.user && S.user.id;
    S.user = sess ? sess.user : null;
    if (ev === 'PASSWORD_RECOVERY') { go('/reset-password', true); return; }
    if ((S.user && S.user.id) !== was) {
      await loadMe(); startRealtime(); refreshBadges();
      if (ev === 'SIGNED_OUT') { try { Object.keys(localStorage).filter((k) => k.startsWith('sv_me_')).forEach((k) => localStorage.removeItem(k)); } catch (e) {} S.recent = []; localStorage.removeItem('servify_recent'); S.cache.clear(); go('/', true); }
    }
  });
  if (qs.get('code') && !S.user) { history.replaceState(null, '', location.pathname + '#/auth'); setTimeout(() => toast(t('That sign-in link didn\u2019t work on this device. Please sign in with your email and password.'), true), 400); }
  if (location.search && (qs.get('code') || qs.get('error'))) history.replaceState(null, '', location.pathname + location.hash);
  if (!localStorage.getItem('servify_onboarded') && !S.user && !location.hash.startsWith('#/listing/')) history.replaceState(null, '', '#/welcome');
  startRealtime(); refreshBadges();
  render();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshBadges(); });
  if ('serviceWorker' in navigator && !isNative && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
