// Servify app — core: client, state, router, UI helpers.
const C = window.SERVIFY_CONFIG;
export const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
export const db = window.supabase.createClient(C.url, C.anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  realtime: { params: { eventsPerSecond: 5 } },
});
export const SITE = C.site;

/* ───────── state ───────── */
export const S = {
  user: null, profile: null, provider: null,
  lang: localStorage.getItem('servify_lang') || ((navigator.language || '').toLowerCase().startsWith('ms') ? 'ms' : 'en'),
  loc: localStorage.getItem('servify_loc') || '',
  unreadChats: 0, unreadNotifs: 0,
  saved: new Set(), recent: JSON.parse(localStorage.getItem('servify_recent') || '[]'),
  cache: new Map(),
};

/* ───────── i18n ───────── */
export function t(s, vars) {
  let out = s;
  if (S.lang === 'ms' && window.STR_MS) {
    if (window.STR_MS[s]) out = window.STR_MS[s];
    else for (const [re, rep] of window.STR_MS_PATTERNS || []) if (re.test(s)) { out = s.replace(re, rep); break; }
  }
  if (vars) for (const k in vars) out = out.split('{' + k + '}').join(vars[k]);
  return out;
}
export function setLang(l) {
  S.lang = l === 'ms' ? 'ms' : 'en';
  localStorage.setItem('servify_lang', S.lang);
  document.documentElement.lang = S.lang === 'ms' ? 'ms' : 'en';
  if (S.user) db.from('profiles').update({ language: S.lang }).eq('id', S.user.id).then(() => {});
}

/* ───────── data ───────── */
export const CATS = [
  ['Cleaning', 'Cleaning', '🧹', 'Pembersihan'], ['AirCon', 'Aircond Services', '❄️', 'Servis Aircond'], ['Repair', 'Home Repair', '🔧', 'Baik Pulih Rumah'],
  ['Tutoring', 'Tutoring', '📚', 'Tuisyen'], ['Catering', 'Catering', '🍽️', 'Katering'], ['Events', 'Event Management', '🎉', 'Pengurusan Majlis'],
  ['Photography', 'Photography', '📸', 'Fotografi'], ['Beauty', 'Beauty & Wellness', '💄', 'Kecantikan'], ['Moving', 'Moving & Delivery', '📦', 'Pindah Rumah & Penghantaran'],
  ['Bridal', 'Bridal & Wedding', '👰', 'Pengantin & Perkahwinan'], ['Pest', 'Pest Control', '🪲', 'Kawalan Serangga'], ['IT', 'IT & Tech', '💻', 'IT & Teknologi'],
  ['Fitness', 'Fitness & Sports', '🏋️', 'Kecergasan & Sukan'], ['PersonalTrainer', 'Personal Training', '🏃', 'Jurulatih Peribadi'], ['Music', 'Music & Performing', '🎵', 'Muzik & Persembahan'],
  ['Pets', 'Pet Care', '🐾', 'Penjagaan Haiwan'], ['Massage', 'Massage & Spa', '💆', 'Urutan & Spa'], ['Laundry', 'Laundry & Ironing', '👕', 'Dobi & Seterika'],
  ['Landscaping', 'Landscaping & Gardening', '🌿', 'Landskap & Taman'], ['Childcare', 'Childcare & Babysitting', '👶', 'Penjagaan Kanak-kanak'], ['Elderly', 'Elderly Care', '🧓', 'Penjagaan Warga Emas'],
  ['Printing', 'Printing & Design', '🖨️', 'Cetakan & Reka Bentuk'], ['Tailor', 'Tailoring & Alterations', '🪡', 'Jahitan & Alter'], ['Driver', 'Driver & Transport', '🚗', 'Pemandu & Pengangkutan'],
];
// Categories the admin approved from provider suggestions (added before "Other")
export async function loadCustomCats() {
  try { const { data } = await db.from('custom_categories').select('slug,label,emoji').order('label'); (data || []).forEach((c) => { if (!CATS.some((x) => x[0] === c.slug)) CATS.push([c.slug, c.label, c.emoji || '🧰', c.label]); }); } catch (e) {}
}
export const catBy = (code) => CATS.find((c) => c[0] === code || c[1] === code) || [code, code || 'Other', '🛠️', code || 'Lain-lain'];
export const catName = (code) => { const c = catBy(code); return S.lang === 'ms' ? c[3] : c[1]; };
export const catEmoji = (code) => catBy(code)[2];
export const LOCS = ['Kuala Lumpur', 'Petaling Jaya', 'Subang Jaya', 'Shah Alam', 'Cyberjaya', 'Putrajaya', 'Selangor', 'Penang', 'Johor Bahru', 'Ipoh', 'Melaka', 'Seremban', 'Kuantan', 'Kota Bharu', 'Kuala Terengganu', 'Alor Setar', 'Kota Kinabalu', 'Sandakan', 'Kuching', 'Miri'];
const LOC_XY = { 'Kuala Lumpur': [3.139, 101.687], 'Petaling Jaya': [3.107, 101.607], 'Subang Jaya': [3.050, 101.585], 'Shah Alam': [3.073, 101.518], 'Cyberjaya': [2.922, 101.650], 'Putrajaya': [2.926, 101.696], 'Selangor': [3.200, 101.550], 'Penang': [5.414, 100.329], 'Johor Bahru': [1.492, 103.741], 'Ipoh': [4.597, 101.090], 'Melaka': [2.189, 102.250], 'Seremban': [2.726, 101.938], 'Kuantan': [3.817, 103.326], 'Kota Bharu': [6.125, 102.238], 'Kuala Terengganu': [5.330, 103.140], 'Alor Setar': [6.121, 100.367], 'Kota Kinabalu': [5.980, 116.073], 'Sandakan': [5.839, 118.117], 'Kuching': [1.553, 110.359], 'Miri': [4.399, 113.991] };
// Nearest listed area to the phone's location (coarse; nothing is stored or sent anywhere)
export function nearestArea() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition((p) => {
      const { latitude: a, longitude: b } = p.coords; let best = null, bd = 1e9;
      for (const [k, [x, y]] of Object.entries(LOC_XY)) { if (k === 'Selangor') continue; const d = (x - a) ** 2 + ((y - b) * Math.cos(a * Math.PI / 180)) ** 2; if (d < bd) { bd = d; best = k; } }
      resolve(bd < 1.2 ? best : null);
    }, () => resolve(null), { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  });
}
export const LISTING_COLS = 'id,user_id,title,category,price,description,provider_name,location,status,created_at,updated_at,view_count,verified,verified_business,founding,photos';

export function photoUrl(path, w) {
  if (!path) return '';
  if (/^https?:/.test(path)) return path;
  const base = `${C.url}/storage/v1/object/public/provider-media/${path.split('/').map(encodeURIComponent).join('/')}`;
  return base;
}

/* ───────── helpers ───────── */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
export function icon(n, cls = '') { return `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${n}"/></svg>`; }
export function money(n) {
  if (n == null || n === '' || isNaN(n)) return t('Ask for price');
  const v = Number(n);
  return 'RM' + v.toLocaleString('en-MY', { maximumFractionDigits: v % 1 ? 2 : 0 });
}
export function ago(iso) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return t('just now');
  if (s < 3600) return t('{n}m ago', { n: Math.floor(s / 60) });
  if (s < 86400) return t('{n}h ago', { n: Math.floor(s / 3600) });
  if (s < 86400 * 7) return t('{n}d ago', { n: Math.floor(s / 86400) });
  return new Date(iso).toLocaleDateString(S.lang === 'ms' ? 'ms-MY' : 'en-MY', { day: 'numeric', month: 'short', year: s > 86400 * 300 ? 'numeric' : undefined });
}
export function clock(iso) { return new Date(iso).toLocaleTimeString(S.lang === 'ms' ? 'ms-MY' : 'en-MY', { hour: 'numeric', minute: '2-digit' }); }
export function dayLabel(iso) {
  const d = new Date(iso), today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  if (diff === 0) return t('Today'); if (diff === 1) return t('Yesterday');
  return d.toLocaleDateString(S.lang === 'ms' ? 'ms-MY' : 'en-MY', { weekday: 'short', day: 'numeric', month: 'short' });
}
export function initials(n) { return (String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase(); }
export function avatar(name, url, cls = '') { return `<span class="avatar ${cls}">${url ? `<img src="${esc(url)}" alt="" loading="lazy">` : esc(initials(name))}</span>`; }
export function stars(r) { const n = Math.round(r || 0); return '<span class="stars" aria-label="' + (r || 0).toFixed(1) + ' / 5">' + '★'.repeat(n) + '<span style="color:#e2ddd5">' + '★'.repeat(5 - n) + '</span></span>'; }
export function friendlyError(e) {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e || '');
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return t('No internet connection. Check your connection and try again.');
  if (/GOOGLE_SIGNUP_BLOCKED|Database error saving new user/i.test(m)) return t('No Servify account uses this Google email. Sign up with your email first, then you can sign in with Google.');
  if (/Invalid login credentials/i.test(m)) return t('Wrong email or password.');
  if (/Email not confirmed/i.test(m)) return t('Please confirm your email first. Check your inbox for the link.');
  if (/User already registered/i.test(m)) return t('An account with this email already exists. Try signing in.');
  if (/rate limit|only request this after/i.test(m)) return t('Too many attempts. Please wait a few minutes and try again.');
  if (/JWT|session/i.test(m) && /expired|invalid|missing/i.test(m)) return t('Your session expired. Please sign in again.');
  if (/row-level security|permission denied for/i.test(m)) return t('You don’t have permission to do that.');
  if (/duplicate key|unique constraint/i.test(m)) return t('That already exists.');
  if (/Password should|weak password|password.*(characters|contain)/i.test(m)) return t('Use at least 8 characters with a capital letter, a small letter and a number.');
  return t(m.replace(/^.*?:\s(?=[A-Z])/, ''));
}

/* toast */
export function toast(msg, bad = false) {
  const el = document.createElement('div'); el.className = 'toast' + (bad ? ' bad' : ''); el.textContent = msg;
  $('#toast-root').appendChild(el); setTimeout(() => el.remove(), bad ? 4200 : 2600);
}

/* bottom sheet */
export function sheet(html, { onOpen, dismissable = true } = {}) {
  return new Promise((resolve) => {
    const root = $('#sheet-root');
    const wrap = document.createElement('div'); wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    root.appendChild(wrap);
    const close = (v) => { wrap.remove(); document.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onPop); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape' && dismissable) close(null); };
    const onPop = () => close(null);
    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap && dismissable) return close(null);
      const b = e.target.closest('[data-v]'); if (b) close(b.dataset.v);
      if (e.target.closest('[data-close]')) close(null);
    });
    wrap._close = close;
    if (onOpen) onOpen(wrap.firstElementChild, close);
  });
}
export function confirmSheet(title, body, okLabel, danger = false) {
  return sheet(`<h2>${esc(title)}</h2><p class="sub">${esc(body)}</p><div class="btns"><button class="btn" data-close>${esc(t('Cancel'))}</button><button class="btn ${danger ? 'dark' : 'primary'}" data-v="ok" style="${danger ? 'background:var(--red);border-color:var(--red)' : ''}">${esc(okLabel)}</button></div>`).then((v) => v === 'ok');
}
export function optionsSheet(title, opts) {
  return sheet(`${title ? `<h2>${esc(title)}</h2>` : ''}<div class="opts">${opts.map((o) => `<button class="opt ${o.danger ? 'danger' : ''} ${o.on ? 'on' : ''}" data-v="${esc(o.v)}">${o.icon ? icon(o.icon) : ''}<span>${esc(o.label)}</span></button>`).join('')}</div>`);
}

/* busy button */
export async function busy(btn, fn) {
  if (!btn) return fn();
  if (btn.disabled) return;
  const html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
  try { return await fn(); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = html; } }
}

/* ───────── router ───────── */
const routes = [];
export function route(pattern, handler, opts = {}) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  routes.push({ re, keys, handler, opts });
}
export function go(path, replace = false) {
  const h = '#' + path;
  if (replace) history.replaceState(null, '', h); else if (location.hash !== h) { history.pushState(null, '', h); S.depth = (S.depth || 0) + 1; }
  render();
}
// In-app back: return to the previous screen if we navigated here inside the app, otherwise to a sensible parent.
export function back(fallback = '/') { if ((S.depth || 0) > 0) history.back(); else go(fallback, true); }
export function currentPath() { return (location.hash.slice(1) || '/').split('?')[0]; }
export function query() { return new URLSearchParams((location.hash.split('?')[1]) || ''); }
let renderSeq = 0;
S._navCount = 0;
export async function render() {
  const seq = ++renderSeq; S._navCount++;
  const path = currentPath();
  for (const r of routes) {
    const m = path.match(r.re);
    if (!m) continue;
    const params = {}; r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
    if (r.opts.auth && !S.user) { sessionStorage.setItem('servify_after_auth', location.hash.slice(1)); return go('/auth', true); }
    if (S.cleanup) { try { S.cleanup(); } catch (e) {} S.cleanup = null; }
    $('#sheet-root').querySelectorAll('.sheet-wrap').forEach((w) => w._close && w._close(null));
    try { await r.handler(params, () => seq === renderSeq); } catch (e) { if (seq === renderSeq) { console.error(e); $('#app').innerHTML = errorScreen(e); } }
    if (seq === renderSeq) window.scrollTo(0, S.restoreScroll || 0), (S.restoreScroll = 0);
    return;
  }
  go('/', true);
}
export function errorScreen(e) {
  return `<div class="screen no-tabs"><div class="head line"><button class="icon-btn" data-back>${icon('back')}</button><h1>Servify</h1></div>
  <div class="empty"><div class="em">😕</div><h3>${esc(t('Something went wrong'))}</h3><p>${esc(friendlyError(e))}</p><button class="btn primary" data-reload>${esc(t('Try again'))}</button></div></div>`;
}

/* ───────── layout ───────── */
export function tabs(active) {
  const isProv = S.profile && S.profile.role === 'provider';
  const tab = (id, href, ic, label, badge) => `<a href="#${href}" class="${active === id ? 'on' : ''}" ${active === id ? 'aria-current="page"' : ''}>${icon(ic)}<span>${esc(label)}</span>${badge ? `<span class="dot">${badge > 99 ? '99+' : badge}</span>` : ''}</a>`;
  return `<nav class="tabs" aria-label="${esc(t('Main'))}">
    ${tab('home', '/', 'home', t('Home'))}
    ${tab('explore', '/explore', 'search', t('Explore'))}
    <a href="#${isProv ? '/listing-edit/new' : '/become-provider'}" class="post" aria-label="${esc(isProv ? t('New listing') : t('Offer a service'))}"><span class="b">${icon('plus')}</span><small>${esc(isProv ? t('List') : t('Offer'))}</small></a>
    ${tab('saved', '/saved', 'heart', t('Saved'))}
    ${tab('me', '/me', 'user', t('Me'))}
  </nav>`;
}
export function header(title, { backBtn = true, right = '', cls = '' } = {}) {
  return `<header class="head ${cls}">${backBtn ? `<button class="icon-btn" data-back aria-label="${esc(t('Back'))}">${icon('back')}</button>` : '<span style="width:8px"></span>'}<h1>${esc(title)}</h1>${right}</header>`;
}
export function mount(html) {
  const app = $('#app'); app.innerHTML = html;
  const head = $('.head', app);
  if (head && head.classList.contains('clear')) {
    const onScroll = () => head.classList.toggle('solid', window.scrollY > 220);
    window.addEventListener('scroll', onScroll, { passive: true });
    const prev = S.cleanup; S.cleanup = () => { window.removeEventListener('scroll', onScroll); prev && prev(); };
  } else if (head) {
    const onScroll = () => head.classList.toggle('line', window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const prev = S.cleanup; S.cleanup = () => { window.removeEventListener('scroll', onScroll); prev && prev(); };
  }
  return app;
}
export function addCleanup(fn) { const prev = S.cleanup; S.cleanup = () => { try { fn(); } catch (e) {} prev && prev(); }; }

/* ───────── cached fetch ───────── */
export async function cached(key, ttlMs, fn) {
  const hit = S.cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.v;
  const v = await fn(); S.cache.set(key, { at: Date.now(), v }); return v;
}
export function bust(prefix) { for (const k of S.cache.keys()) if (k.startsWith(prefix)) S.cache.delete(k); }

/* ───────── external links ───────── */
export function openExternal(url) {
  try {
    const u = new URL(url, SITE);
    if (u.protocol === 'tel:' || u.protocol === 'mailto:') { location.href = u.href; return; }
    if (u.protocol !== 'https:') return;
    if (isNative) { location.href = u.href; return; } // Capacitor opens non-app URLs in the system browser
    window.open(u.href, '_blank', 'noopener');
  } catch (e) {}
}
export function waLink(phone, text) {
  let p = String(phone || '').replace(/\D/g, '');
  if (p.startsWith('0')) p = '6' + p; else if (!p.startsWith('60')) p = '60' + p;
  return `https://wa.me/${p}${text ? '?text=' + encodeURIComponent(text) : ''}`;
}
export function validPhoneMY(p) { const d = String(p || '').replace(/\D/g, ''); return /^(?:60|0)1\d{8,9}$/.test(d) || /^(?:60|0)[3-9]\d{7,8}$/.test(d); }
