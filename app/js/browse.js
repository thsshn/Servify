// Home, Explore/search, Listing detail, Provider page, Saved
import { db, S, t, esc, icon, money, ago, mount, tabs, header, go, toast, sheet, confirmSheet, optionsSheet, busy, CATS, LOCS, catName, catEmoji, LISTING_COLS, photoUrl, avatar, stars, friendlyError, query, waLink, openExternal, cached, bust, addCleanup, SITE, $, $$, initials, nearestArea } from './core.js';

/* ───────── shared ───────── */
const BM_SYNONYMS = {
  cuci: 'Cleaning', bersih: 'Cleaning', pembersihan: 'Cleaning', cleaner: 'Cleaning', maid: 'Cleaning',
  aircond: 'AirCon', 'air-cond': 'AirCon', 'air cond': 'AirCon', penghawa: 'AirCon', ac: 'AirCon',
  tuisyen: 'Tutoring', tuition: 'Tutoring', tutor: 'Tutoring', cikgu: 'Tutoring', guru: 'Tutoring', spm: 'Tutoring',
  katering: 'Catering', makanan: 'Catering', masak: 'Catering', food: 'Catering',
  majlis: 'Events', kenduri: 'Events', event: 'Events', birthday: 'Events',
  gambar: 'Photography', jurugambar: 'Photography', photographer: 'Photography', foto: 'Photography',
  solek: 'Beauty', makeup: 'Beauty', kecantikan: 'Beauty', rambut: 'Beauty', salon: 'Beauty',
  pindah: 'Moving', lori: 'Moving', mover: 'Moving', penghantaran: 'Moving',
  pengantin: 'Bridal', kahwin: 'Bridal', wedding: 'Bridal', nikah: 'Bridal',
  serangga: 'Pest', anai: 'Pest', lipas: 'Pest', termite: 'Pest', pest: 'Pest',
  baiki: 'Repair', paip: 'Repair', plumber: 'Repair', elektrik: 'Repair', electrician: 'Repair', handyman: 'Repair', tukang: 'Repair',
  komputer: 'IT', laptop: 'IT', website: 'IT',
  urut: 'Massage', spa: 'Massage', dobi: 'Laundry', seterika: 'Laundry', laundry: 'Laundry',
  kebun: 'Landscaping', rumput: 'Landscaping', taman: 'Landscaping', garden: 'Landscaping',
  babysitter: 'Childcare', pengasuh: 'Childcare', nanny: 'Childcare', 'warga emas': 'Elderly', jaga: 'Elderly',
  kucing: 'Pets', anjing: 'Pets', grooming: 'Pets', haiwan: 'Pets',
  jahit: 'Tailor', tailor: 'Tailor', cetak: 'Printing', print: 'Printing', pemandu: 'Driver', driver: 'Driver', gym: 'Fitness', muzik: 'Music',
};
function guessCategory(q) {
  const s = q.toLowerCase().trim();
  if (BM_SYNONYMS[s]) return BM_SYNONYMS[s];
  for (const w of s.split(/\s+/)) if (BM_SYNONYMS[w]) return BM_SYNONYMS[w];
  const c = CATS.find((c) => c[1].toLowerCase() === s || c[3].toLowerCase() === s || c[0].toLowerCase() === s);
  return c ? c[0] : null;
}

async function ratingsFor(ids) {
  if (!ids.length) return {};
  const { data } = await db.from('reviews').select('listing_id,rating').in('listing_id', ids.slice(0, 200));
  const m = {};
  (data || []).forEach((r) => { (m[r.listing_id] = m[r.listing_id] || []).push(r.rating); });
  const out = {}; for (const k in m) out[k] = { avg: m[k].reduce((a, b) => a + b, 0) / m[k].length, n: m[k].length };
  return out;
}
function isDemo(l) { return /^\s*\[demo\]/i.test(l.provider_name || '') || /^\s*\[demo\]/i.test(l.title || ''); }
// Once real providers are live, hide the sample listings from browsing.
// Also hides listings from providers this person has blocked.
export const dropSamples = (list0) => { const list = list0.filter((l) => !(S.blocked && S.blocked.has(l.user_id))); return list.some((l) => !isDemo(l)) ? list.filter((l) => !isDemo(l)) : list; };
export const cleanName = (n) => String(n || '').replace(/^\s*\[demo\]\s*/i, '');

export function card(l, r, { wide = false } = {}) {
  const ph = (l.photos || [])[0];
  const saved = S.saved.has(l.id);
  return `<a class="lcard" href="#/listing/${esc(l.id)}" ${wide ? '' : ''}>
    <div class="ph">${ph ? `<img src="${esc(photoUrl(ph))}" alt="" loading="lazy">` : `<div class="emo" style="background:${bgFor(l.category)}">${catEmoji(l.category)}</div>`}
      <div class="tagrow">${isDemo(l) ? `<span class="badge p">${esc(t('Sample'))}</span>` : l.verified ? `<span class="badge v">${icon('shield', 'sm')}${esc(t('Verified'))}</span>` : ''}</div>
    </div>
    <button class="save ${saved ? 'on' : ''}" data-save="${esc(l.id)}" aria-label="${esc(saved ? t('Remove from saved') : t('Save'))}" aria-pressed="${saved}">${icon('heart', 'sm')}</button>
    <div class="b"><div class="t">${esc(l.title)}</div><div class="p">${esc(money(l.price))}</div>
      <div class="m">${icon('pin', 'sm')}<span style="overflow:hidden;text-overflow:ellipsis">${esc(l.location || '')}</span>${r ? `<span style="margin-left:auto;color:var(--ink-2);font-weight:600">★ ${r.avg.toFixed(1)}</span>` : ''}</div></div>
  </a>`;
}
const BG = ['#fff4f0', '#f0f4ff', '#f5f0ff', '#f0fff8', '#fff9e6', '#fff0f8', '#f0f8ff', '#f5fff0'];
function bgFor(cat) { let h = 0; for (const ch of String(cat)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return BG[h % BG.length]; }
function skeletonGrid(n = 4) { return `<div class="grid2">${Array.from({ length: n }, () => '<div class="lcard"><div class="ph sk" style="border-radius:0"></div><div class="b"><div class="sk" style="height:14px;margin-bottom:6px"></div><div class="sk" style="height:14px;width:60%"></div></div></div>').join('')}</div>`; }

export async function toggleSave(id, btn) {
  if (!S.user) { sessionStorage.setItem('servify_after_auth', location.hash.slice(1)); toast(t('Sign in to save listings')); return go('/auth'); }
  const was = S.saved.has(id);
  if (was) S.saved.delete(id); else S.saved.add(id);
  if (btn) { btn.classList.toggle('on', !was); btn.setAttribute('aria-pressed', String(!was)); }
  const { error } = await db.from('profiles').update({ saved_listings: [...S.saved] }).eq('id', S.user.id);
  if (error) { if (was) S.saved.add(id); else S.saved.delete(id); btn && btn.classList.toggle('on', was); toast(friendlyError(error), true); return; }
  toast(was ? t('Removed from saved') : t('Saved'));
}
function bindSaves(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-save]'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); toggleSave(b.dataset.save, b);
  });
}
async function pickArea(current) {
  const v = await optionsSheet(t('Where do you need the service?'), [{ v: '__near', label: t('Use my current location'), icon: 'pin' }, { v: '__all', label: t('All of Malaysia'), icon: 'globe', on: !current }, ...LOCS.map((l) => ({ v: l, label: l, icon: 'pin', on: current === l }))]);
  if (v == null) return null;
  if (v === '__all') return '';
  if (v === '__near') {
    toast(t('Finding your area…'));
    const a = await nearestArea();
    if (!a) { toast(t('Couldn\u2019t get your location. Allow location access or pick your area.'), true); return null; }
    toast(t('Showing services in {loc}', { loc: a })); return a;
  }
  return v;
}
async function pickLocation() {
  const v = await pickArea(S.loc); if (v === null) return false;
  S.loc = v; localStorage.setItem('servify_loc', v); return true;
}

/* ───────── Home ───────── */
export async function home() {
  const name = S.profile && S.profile.full_name ? S.profile.full_name.split(' ')[0] : '';
  const app = mount(`<div class="screen">
    <header class="head"><span style="width:6px"></span><span class="logo" style="font-size:19px"><i style="width:30px;height:30px;font-size:16px">S</i>Servify</span><span style="flex:1"></span>
      <button class="loc-chip" id="loc">${icon('pin', 'sm')}<span>${esc(S.loc || t('All Malaysia'))}</span>${icon('down', 'sm')}</button>
      <a class="icon-btn" href="#/notifications" aria-label="${esc(t('Notifications'))}">${icon('bell')}<span class="dot" data-badge="notifs" ${S.unreadNotifs ? '' : 'hidden'}>${S.unreadNotifs}</span></a></header>
    <div class="hero"><div class="hello">${esc(name ? t('Hi {name} 👋', { name }) : t('Welcome 👋'))}</div><h1>${esc(t('What do you need done today?'))}</h1>
      <button class="search-bar" id="sb">${icon('search')}<span>${esc(t('Search cleaning, aircond, tuition…'))}</span></button></div>
    <div class="section"><div class="cats">${CATS.slice(0, 7).map((c) => `<a class="cat" href="#/explore?cat=${c[0]}"><span class="ci">${c[2]}</span>${esc(catName(c[0]))}</a>`).join('')}
      <button class="cat" id="allcats"><span class="ci">${icon('list')}</span>${esc(t('All'))}</button></div></div>
    <div id="provstrip"></div>
    <div class="section"><div class="hscroll">
      <a class="promo a" href="#/explore?verified=1"><div><h3>${esc(t('Only IC-verified providers'))}</h3><p>${esc(t('Look for the green Verified badge — we check every MyKad.'))}</p></div><span class="em">🛡️</span></a>
      <a class="promo b" href="#${S.profile && S.profile.role === 'provider' ? '/listing-edit/new' : '/become-provider'}"><div><h3>${esc(t('Got a skill? Get customers.'))}</h3><p>${esc(t('List your service free during our beta.'))}</p></div><span class="em">💼</span></a>
      <a class="promo c" href="#/safety"><div><h3>${esc(t('Stay safe'))}</h3><p>${esc(t('Never pay a deposit to someone you haven’t checked.'))}</p></div><span class="em">✅</span></a>
    </div></div>
    <div id="recent"></div>
    <div id="verified"></div>
    <div class="section"><div class="section-h"><h2>${esc(S.loc ? t('New in {loc}', { loc: S.loc }) : t('New on Servify'))}</h2><a href="#/explore${S.loc ? '?loc=' + encodeURIComponent(S.loc) : ''}">${esc(t('See all'))}</a></div><div id="fresh">${skeletonGrid(4)}</div></div>
  </div>${tabs('home')}`);
  bindSaves(app);
  $('#sb').onclick = () => go('/explore?focus=1');
  $('#allcats').onclick = () => optionsSheet(t('All categories'), CATS.map((c) => ({ v: c[0], label: c[2] + '  ' + catName(c[0]) }))).then((v) => v && go('/explore?cat=' + v));
  $('#loc').onclick = async () => { if (await pickLocation()) home(); };

  if (S.profile && S.profile.role === 'provider') providerStrip();
  let q = db.from('listings').select(LISTING_COLS).eq('status', 'active').order('created_at', { ascending: false }).limit(40);
  if (S.loc) q = q.ilike('location', '%' + S.loc.replace(/[%_,()]/g, '') + '%');
  const { data, error } = await cached('home:' + S.loc, 60000, () => q);
  if (!$('#fresh')) return;
  if (error) { $('#fresh').innerHTML = `<div class="empty"><h3>${esc(t('Couldn’t load listings'))}</h3><p>${esc(friendlyError(error))}</p><button class="btn" data-reload>${esc(t('Try again'))}</button></div>`; return; }
  let list = dropSamples(data || []).slice().sort((a, b) => isDemo(a) - isDemo(b));
  if (!$('#fresh')) return;
  const r = await cached('rat:' + S.loc, 60000, () => ratingsFor(list.map((l) => l.id)));
  if (!$('#fresh')) return;
  const ver = list.filter((l) => l.verified).slice(0, 10);
  if (ver.length) $('#verified').innerHTML = `<div class="section"><div class="section-h"><h2>${esc(t('Verified providers'))}</h2><a href="#/explore?verified=1">${esc(t('See all'))}</a></div><div class="hscroll">${ver.map((l) => card(l, r[l.id])).join('')}</div></div>`;
  $('#fresh').innerHTML = list.length ? `<div class="grid2">${list.slice(0, 12).map((l) => card(l, r[l.id])).join('')}</div>`
    : S.loc ? `<div class="empty"><div class="em">🔎</div><h3>${esc(t('Nothing here yet'))}</h3><p>${esc(t('No listings in {loc} yet. Try all of Malaysia.', { loc: S.loc }))}</p><button class="btn" id="allmy">${esc(t('Show all of Malaysia'))}</button></div>`
    : `<div class="empty"><div class="em">🚀</div><h3>${esc(t('We’re onboarding our first verified providers'))}</h3><p>${esc(t('Every provider is MyKad-checked before going live, so listings appear here soon. Offer a service? Be one of the first — it’s free during our beta.'))}</p><a class="btn primary" href="#${S.profile && S.profile.role === 'provider' ? '/listing-edit/new' : '/become-provider'}">${esc(t('List my service free'))}</a></div>`;
  const allmy = $('#allmy'); if (allmy) allmy.onclick = () => { S.loc = ''; localStorage.setItem('servify_loc', ''); home(); };
  // recently viewed
  const rec = S.recent.slice(0, 10);
  if (rec.length) {
    const { data: rd } = await db.from('listings').select(LISTING_COLS).in('id', rec).eq('status', 'active');
    const byId = Object.fromEntries((rd || []).map((x) => [x.id, x]));
    const items = rec.map((id) => byId[id]).filter(Boolean);
    if (!$('#recent')) return;
    if (items.length && $('#recent')) $('#recent').innerHTML = `<div class="section"><div class="section-h"><h2>${esc(t('Recently viewed'))}</h2></div><div class="hscroll">${items.map((l) => card(l, r[l.id])).join('')}</div></div>`;
  }
}

async function providerStrip() {
  const [ls, ct, kv] = await Promise.all([
    db.from('listings').select('id,status').eq('user_id', S.user.id),
    db.from('contacts').select('id', { count: 'exact', head: true }).eq('provider_user_id', S.user.id).eq('status', 'new'),
    db.from('provider_verifications').select('status').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(1),
  ]);
  const el = $('#provstrip'); if (!el) return;
  const rows = ls.data || [], live = rows.filter((x) => x.status === 'active').length, review = rows.filter((x) => x.status === 'pending').length, fix = rows.filter((x) => x.status === 'rejected').length;
  const k = kv.data && kv.data[0] && kv.data[0].status;
  const todo = k !== 'approved' && k !== 'pending' ? [`#/verify`, '🛡️', t('Activate your provider account'), t('Verify your MyKad to activate your account. Listing is free during our beta.')]
    : k === 'pending' ? ['#/verify', '⏳', t('Your MyKad is being checked'), t('We\u2019ll activate your account once it\u2019s approved. Listing is free during our beta.')]
    : !rows.length ? ['#/listing-edit/new', '📋', t('Create your first listing'), t('Customers can\u2019t find you yet')]
    : fix ? ['#/my-listings', '✏️', t('{n} listing needs changes', { n: fix }), t('Fix it and send it back for review')]
    : (ct.count || 0) ? ['#/leads', '📩', t('{n} new customer leads', { n: ct.count }), t('Reply fast — customers pick whoever answers first')] : null;
  el.innerHTML = `<div class="section"><div class="section-h"><h2>${esc(t('Your business'))}</h2><a href="#/my-listings">${esc(t('Manage'))}</a></div>
    <div class="stat-row" style="padding-top:0"><a class="stat" href="#/my-listings"><div class="v">${live}</div><div class="l">${esc(t('Live listings'))}</div></a><a class="stat" href="#/my-listings"><div class="v">${review}</div><div class="l">${esc(t('In review'))}</div></a><a class="stat" href="#/leads"><div class="v" style="color:${ct.count ? 'var(--accent)' : 'inherit'}">${ct.count || 0}</div><div class="l">${esc(t('New leads'))}</div></a></div>
    ${todo ? `<a class="lrow" href="${todo[0]}" style="margin:10px 16px 0"><span class="ph" style="width:44px;height:44px;font-size:22px">${todo[1]}</span><span style="flex:1"><span class="t" style="display:block">${esc(todo[2])}</span><span class="m">${esc(todo[3])}</span></span>${icon('chev')}</a>` : ''}</div>`;
}

/* ───────── Explore / search ───────── */
const SORTS = [['new', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['popular', 'Most viewed'], ['rating', 'Top rated']];
export async function explore() {
  const qp = query();
  const st = { q: qp.get('q') || '', cat: qp.get('cat') || '', loc: qp.has('loc') ? qp.get('loc') : S.loc, verified: qp.get('verified') === '1', sort: qp.get('sort') || 'new', min: qp.get('min') || '', max: qp.get('max') || '' };
  const app = mount(`<div class="screen">
    <header class="head line"><div class="searchhead" style="padding-left:8px"><label class="wrap"><span class="sr">${esc(t('Search'))}</span>${icon('search', 'sm')}<input class="input" id="q" type="search" enterkeyhint="search" autocomplete="off" maxlength="80" placeholder="${esc(t('Search services'))}" value="${esc(st.q)}"></label></div>
      <button class="icon-btn" id="filters" aria-label="${esc(t('Filters'))}">${icon('filter')}</button></header>
    <div style="padding-top:12px" class="chips" id="catchips">
      <button class="chip ${!st.cat ? 'on' : ''}" data-cat="">${esc(t('All'))}</button>${CATS.map((c) => `<button class="chip ${st.cat === c[0] ? 'on' : ''}" data-cat="${c[0]}">${c[2]} ${esc(catName(c[0]))}</button>`).join('')}</div>
    <div class="chips" style="margin-top:8px">
      <button class="chip ${st.loc ? 'on' : ''}" id="locchip">${icon('pin', 'sm')}${esc(st.loc || t('All Malaysia'))}</button>
      <button class="chip ${st.verified ? 'on' : ''}" id="verchip">${icon('shield', 'sm')}${esc(t('Verified only'))}</button>
      <button class="chip" id="sortchip">${esc(t(SORTS.find((s) => s[0] === st.sort)[1]))} ${icon('down', 'sm')}</button>
      ${st.min || st.max ? `<button class="chip on" id="pricechip">RM${esc(st.min || '0')}–${esc(st.max || '∞')} ✕</button>` : ''}
    </div>
    <div class="count-line"><span id="count"></span></div>
    <div id="res">${skeletonGrid(6)}</div>
  </div>${tabs('explore')}`);
  bindSaves(app);
  const push = (patch) => {
    const n = { ...st, ...patch }; const p = new URLSearchParams();
    if (n.q) p.set('q', n.q); if (n.cat) p.set('cat', n.cat); if (n.loc !== S.loc || qp.has('loc')) p.set('loc', n.loc || '');
    if (n.verified) p.set('verified', '1'); if (n.sort !== 'new') p.set('sort', n.sort); if (n.min) p.set('min', n.min); if (n.max) p.set('max', n.max);
    go('/explore' + (p.toString() ? '?' + p : ''), true);
  };
  const qi = $('#q');
  if (qp.get('focus')) setTimeout(() => qi.focus(), 50);
  let deb; qi.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => { if (qi.value.trim() !== st.q) push({ q: qi.value.trim() }); }, 450); });
  qi.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(deb); qi.blur(); push({ q: qi.value.trim() }); } });
  $('#catchips').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) push({ cat: b.dataset.cat }); });
  $('#locchip').onclick = async () => { const v = await pickArea(st.loc); if (v !== null) push({ loc: v }); };
  $('#verchip').onclick = () => push({ verified: !st.verified });
  $('#sortchip').onclick = () => optionsSheet(t('Sort by'), SORTS.map((s) => ({ v: s[0], label: t(s[1]), on: st.sort === s[0] }))).then((v) => v && push({ sort: v }));
  const pc = $('#pricechip'); if (pc) pc.onclick = () => push({ min: '', max: '' });
  $('#filters').onclick = () => sheet(`<h2>${esc(t('Filters'))}</h2><p class="sub">${esc(t('Price range (RM)'))}</p>
    <div style="display:flex;gap:10px"><div class="field" style="flex:1"><label for="fmin">${esc(t('Min'))}</label><input class="input" id="fmin" inputmode="numeric" value="${esc(st.min)}" maxlength="6"></div><div class="field" style="flex:1"><label for="fmax">${esc(t('Max'))}</label><input class="input" id="fmax" inputmode="numeric" value="${esc(st.max)}" maxlength="6"></div></div>
    <label class="check"><input type="checkbox" id="fver" ${st.verified ? 'checked' : ''}> ${esc(t('Only show IC-verified providers'))}</label>
    <div class="btns"><button class="btn" data-v="clear">${esc(t('Clear all'))}</button><button class="btn primary" data-v="apply">${esc(t('Show results'))}</button></div>`, {
    onOpen: (el) => { el._vals = () => ({ min: (el.querySelector('#fmin').value || '').replace(/\D/g, ''), max: (el.querySelector('#fmax').value || '').replace(/\D/g, ''), verified: el.querySelector('#fver').checked }); S._f = el; },
  }).then((v) => {
    if (v === 'clear') push({ min: '', max: '', verified: false, cat: '', q: '' });
    else if (v === 'apply' && S._f) push(S._f._vals());
  });

  // query
  let cat = st.cat; const q = st.q.replace(/[%_,()*\\:"']/g, ' ').trim().slice(0, 80);
  let guessed = null;
  if (q && !cat) guessed = guessCategory(q);
  let sel = db.from('listings').select(LISTING_COLS).eq('status', 'active');
  if (cat) sel = sel.eq('category', cat);
  if (q) {
    const terms = [`title.ilike.%${q}%`, `description.ilike.%${q}%`, `provider_name.ilike.%${q}%`, `location.ilike.%${q}%`];
    if (guessed) terms.push(`category.eq.${guessed}`);
    sel = sel.or(terms.join(','));
  }
  if (st.loc) sel = sel.ilike('location', '%' + st.loc.replace(/[%_,()]/g, '') + '%');
  if (st.verified) sel = sel.eq('verified', true);
  if (st.min) sel = sel.gte('price', Number(st.min));
  if (st.max) sel = sel.lte('price', Number(st.max));
  if (st.sort === 'price_asc') sel = sel.order('price', { ascending: true, nullsFirst: false });
  else if (st.sort === 'price_desc') sel = sel.order('price', { ascending: false, nullsFirst: false });
  else if (st.sort === 'popular') sel = sel.order('view_count', { ascending: false });
  else sel = sel.order('created_at', { ascending: false });
  const { data, error } = await sel.limit(100);
  if (!$('#res')) return;
  if (error) { $('#res').innerHTML = `<div class="empty"><h3>${esc(t('Couldn’t search'))}</h3><p>${esc(friendlyError(error))}</p><button class="btn" data-reload>${esc(t('Try again'))}</button></div>`; return; }
  let list = dropSamples(data || []);
  const r = await ratingsFor(list.map((l) => l.id));
  if (st.sort === 'rating') list = list.slice().sort((a, b) => ((r[b.id] && r[b.id].avg) || 0) - ((r[a.id] && r[a.id].avg) || 0));
  else if (st.sort === 'new') list = list.slice().sort((a, b) => isDemo(a) - isDemo(b));
  $('#count').textContent = list.length === 1 ? t('1 result') : t('{n} results', { n: list.length });
  $('#res').innerHTML = list.length ? `<div class="grid2">${list.map((l) => card(l, r[l.id])).join('')}</div>`
    : `<div class="empty"><div class="em">🔍</div><h3>${esc(t('No matches'))}</h3><p>${esc(t('Try a different word, another area, or remove some filters.'))}</p><button class="btn" id="clearall">${esc(t('Clear filters'))}</button></div>`;
  const ca = $('#clearall'); if (ca) ca.onclick = () => go('/explore?loc=', true);
}

/* ───────── Listing detail ───────── */
export async function listing({ id }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return go('/', true);
  mount(`<div class="screen no-tabs">${header('', { cls: 'clear' })}<div class="gallery sk" style="border-radius:0"></div><div class="detail"><div class="sk" style="height:26px;margin-bottom:10px"></div><div class="sk" style="height:22px;width:40%"></div></div></div>`);
  const { data: l, error } = await db.from('listings').select(LISTING_COLS).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!l) {
    mount(`<div class="screen no-tabs">${header(t('Listing'))}<div class="empty"><div class="em">🫥</div><h3>${esc(t('This listing isn’t available'))}</h3><p>${esc(t('It may have been removed or paused by the provider.'))}</p><a class="btn primary" href="#/explore">${esc(t('Browse services'))}</a></div></div>`);
    return;
  }
  // recently viewed
  S.recent = [l.id, ...S.recent.filter((x) => x !== l.id)].slice(0, 20); localStorage.setItem('servify_recent', JSON.stringify(S.recent));
  db.rpc('increment_listing_views', { listing_id: l.id }).then(() => {}, () => {});
  const mine = S.user && S.user.id === l.user_id;
  const [rv, prof, stats, more] = await Promise.all([
    db.from('reviews').select('id,rating,comment,reviewer_name,created_at,provider_response,verified_customer,reviewer_id').eq('listing_id', id).order('created_at', { ascending: false }).limit(50),
    db.rpc('get_public_provider_profile', { p_id: l.user_id }),
    db.rpc('get_provider_stats', { p_id: l.user_id }),
    db.from('listings').select(LISTING_COLS).eq('user_id', l.user_id).eq('status', 'active').neq('id', id).limit(6),
  ]);
  const reviews = rv.data || [], pr = prof.data || null, st = stats.data || {};
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  const photos = (l.photos || []).filter(Boolean);
  const pname = (pr && pr.business_name) || cleanName(l.provider_name) || t('Provider');
  const demo = isDemo(l);
  const resp = st.response_minutes != null ? (st.response_minutes < 60 ? t('Usually replies within {n} min', { n: Math.max(5, st.response_minutes) }) : st.response_minutes < 1440 ? t('Usually replies within {n} h', { n: Math.round(st.response_minutes / 60) }) : t('Usually replies within a day')) : '';
  const app = mount(`<div class="screen flush with-bar">
    ${header('', { cls: 'clear', right: `<span style="flex:1"></span><button class="icon-btn" id="share" aria-label="${esc(t('Share'))}">${icon('share')}</button><button class="icon-btn" id="more" aria-label="${esc(t('More'))}">${icon('more')}</button>` })}
    <div class="gallery"><div class="track" id="track">${photos.length ? photos.map((p) => `<img src="${esc(photoUrl(p))}" alt="${esc(l.title)}">`).join('') : `<div class="emo" style="background:${bgFor(l.category)}">${catEmoji(l.category)}</div>`}</div>${photos.length > 1 ? `<span class="count" id="pc">1 / ${photos.length}</span>` : ''}</div>
    <div class="detail">
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><span class="badge g">${catEmoji(l.category)} ${esc(catName(l.category))}</span>${l.verified ? `<span class="badge v">${icon('shield', 'sm')}${esc(t('IC verified'))}</span>` : ''}${l.verified_business ? `<span class="badge b">${esc(t('SSM registered'))}</span>` : ''}${l.founding ? `<span class="badge f">★ ${esc(t('Founding provider'))}</span>` : ''}${isDemo(l) ? `<span class="badge p">${esc(t('Sample listing'))}</span>` : ''}</div>
      <h1>${esc(l.title)}</h1>
      <div class="price">${esc(money(l.price))} ${l.price ? `<small>${esc(t('starting price'))}</small>` : ''}</div>
      <div class="meta"><span>${icon('pin', 'sm')}${esc(l.location || '—')}</span>${reviews.length ? `<span>★ ${avg.toFixed(1)} (${reviews.length})</span>` : ''}<span>${icon('eye', 'sm')}${esc(t('{n} views', { n: l.view_count || 0 }))}</span><span>${icon('clock', 'sm')}${esc(ago(l.updated_at || l.created_at))}</span></div>
      ${mine ? `<div class="banner info" style="margin:14px 0 0">${icon('info')}<span>${esc(t('This is your listing. Customers see it like this.'))} <a class="link" href="#/listing-edit/${esc(l.id)}">${esc(t('Edit'))}</a></span></div>` : ''}
      <a class="pcard" href="#/provider/${esc(l.user_id)}">${avatar(pname, pr && pr.avatar_url)}<div style="flex:1;min-width:0"><div style="font-weight:700;display:flex;gap:6px;align-items:center">${esc(pname)}${st.verified ? `<span style="color:var(--green)">${icon('shield', 'sm')}</span>` : ''}</div><div style="font-size:12.5px;color:var(--muted)">${esc(resp || (pr && pr.tagline) || t('View profile and other services'))}</div></div>${icon('chev')}</a>
      <div class="section" style="margin-top:20px"><h2 style="font-size:17px;margin-bottom:8px">${esc(t('About this service'))}</h2><div class="desc clamp" id="desc">${esc(l.description || '')}</div><button class="link" id="readmore" style="margin-top:6px" hidden>${esc(t('Read more'))}</button></div>
      <div class="safety" style="margin-top:18px">${icon('shield')}<span>${esc(t('Never pay a full deposit before meeting the provider or seeing their work. Report anything suspicious.'))}</span></div>
      <div class="section" style="margin-top:22px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:17px">${esc(t('Reviews'))} ${reviews.length ? `<span style="font-family:'DM Sans';font-weight:500;color:var(--muted);font-size:14px">★ ${avg.toFixed(1)} · ${reviews.length}</span>` : ''}</h2>${!mine ? `<button class="link" id="writerev">${esc(t('Review this service'))}</button>` : ''}</div>
        <div id="reviews">${reviews.length ? reviews.slice(0, 5).map((r) => reviewHtml(r, mine)).join('') : `<p style="color:var(--muted);font-size:14px">${esc(t('No reviews yet. Customers who contact this provider through Servify can leave one.'))}</p>`}</div>
        ${reviews.length > 5 ? `<button class="btn block sm" id="allrev" style="margin-top:8px">${esc(t('See all {n} reviews', { n: reviews.length }))}</button>` : ''}</div>
      ${more.data && more.data.length ? `<div class="section" style="margin:24px -16px 0"><div class="section-h"><h2>${esc(t('More from {name}', { name: pname }))}</h2></div><div class="hscroll">${more.data.map((x) => card(x)).join('')}</div></div>` : ''}
      <div style="display:flex;justify-content:center;gap:18px;flex-wrap:wrap;margin-top:22px"><button class="link" id="report" style="color:var(--muted)">${icon('flag', 'sm')} ${esc(t('Report this listing'))}</button><button class="link" id="reportprovider" style="color:var(--muted)">${icon('flag', 'sm')} ${esc(t('Report provider'))}</button></div>
    </div>
    ${mine ? '' : demo ? `<div class="actionbar"><div class="banner warn" style="margin:0;flex:1">${icon('info')}<span>${esc(t('This is a sample listing to show how Servify works. It can\u2019t be contacted.'))}</span></div></div>` : `<div class="actionbar">
      <button class="btn sq ${S.saved.has(l.id) ? 'on' : ''}" id="savebtn" aria-label="${esc(t('Save'))}" aria-pressed="${S.saved.has(l.id)}">${icon('heart')}</button>
      <button class="btn sq" id="callbtn" aria-label="${esc(t('Call'))}">${icon('phone')}</button>
      <button class="btn green" id="wabtn">${icon('wa')}WhatsApp</button></div>`}
  </div>`);
  bindSaves(app);
  const tr = $('#track'); if (tr && photos.length > 1) tr.addEventListener('scroll', () => { const i = Math.round(tr.scrollLeft / tr.clientWidth) + 1; $('#pc').textContent = `${i} / ${photos.length}`; }, { passive: true });
  const rm = $('#readmore'); const dsc = $('#desc'); if (rm && dsc.scrollHeight > dsc.clientHeight + 4) rm.hidden = false; if (rm) rm.onclick = () => { $('#desc').classList.remove('clamp'); rm.remove(); };
  const ar = $('#allrev'); if (ar) ar.onclick = () => { $('#reviews').innerHTML = reviews.map((r) => reviewHtml(r, mine)).join(''); ar.remove(); };
  $('#share').onclick = async () => {
    const url = `${SITE}/provider-profile.html?id=${encodeURIComponent(l.user_id)}&listing=${encodeURIComponent(l.id)}`;
    try { if (navigator.share) await navigator.share({ title: l.title, text: t('Check out {title} on Servify', { title: l.title }), url }); else { await navigator.clipboard.writeText(url); toast(t('Link copied')); } } catch (e) {}
  };
  $('#more').onclick = async () => {
    const v = await optionsSheet('', [{ v: 'report', label: t('Report this listing'), icon: 'flag', danger: true }, ...(S.user && !mine ? [{ v: 'block', label: t('Block this provider'), icon: 'block', danger: true }] : [])]);
    if (v === 'report') reportListing(l); else if (v === 'block' && (await blockUser(l.user_id, pname))) { S.cache && S.cache.clear && S.cache.clear(); go('/', true); }
  };
  $('#report').onclick = () => reportListing(l);\n  $('#reportprovider').onclick = () => reportListing(l, 'provider');
  const wr = $('#writerev'); if (wr) wr.onclick = () => writeReview(l);
  if (wr && query().get('review') === '1') setTimeout(() => writeReview(l), 300);
  if (mine) $('#reviews').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-reply]'); if (!b) return;
    const v = await sheet(`<h2>${esc(t('Reply to this review'))}</h2><p class="sub">${esc(t('Your reply is public. Be polite — it shows future customers how you handle feedback.'))}</p>
      <div class="field"><textarea class="input" id="rpt" maxlength="1000" placeholder="${esc(t('e.g. Thank you! Glad the aircond is cold again.'))}"></textarea></div>
      <div class="btns"><button class="btn" data-close>${esc(t('Cancel'))}</button><button class="btn primary" id="rps">${esc(t('Post reply'))}</button></div>`, {
      onOpen: (el, close) => { el.querySelector('#rps').onclick = (ev) => busy(ev.currentTarget, async () => {
        const txt = el.querySelector('#rpt').value.trim(); if (txt.length < 2) { toast(t('Write a reply first'), true); return; }
        const { error: re } = await db.from('reviews').update({ provider_response: txt, provider_response_at: new Date().toISOString() }).eq('id', b.dataset.reply);
        if (re) { toast(friendlyError(re), true); return; } close('ok');
      }); },
    });
    if (v === 'ok') { toast(t('Reply posted')); listing({ id: l.id }); }
  });
  if (mine || demo) return;
  $('#savebtn').onclick = async (e) => { const b = e.currentTarget; await toggleSave(l.id, null); b.classList.toggle('on', S.saved.has(l.id)); b.setAttribute('aria-pressed', String(S.saved.has(l.id))); };
  const needAuth = () => { if (S.user) return false; sessionStorage.setItem('servify_after_auth', location.hash.slice(1)); toast(t('Sign in to contact providers — it keeps everyone safe')); go('/auth'); return true; };
  async function phone() {
    const { data, error: e2 } = await db.from('listings').select('phone').eq('id', l.id).maybeSingle();
    if (e2 || !data || !data.phone) { toast(t('This provider hasn’t added a phone number yet.'), true); return null; }
    return data.phone;
  }
  $('#wabtn').onclick = (e) => busy(e.currentTarget, async () => {
    if (needAuth()) return; const p = await phone(); if (!p) return;
    db.from('contact_events').insert({ listing_id: l.id, channel: 'whatsapp' }).then(() => {}, () => {});
    openExternal(waLink(p, t('Hi, I found your service “{title}” on Servify. Are you available?', { title: l.title })));
  });
  $('#callbtn').onclick = (e) => busy(e.currentTarget, async () => {
    if (needAuth()) return; const p = await phone(); if (!p) return;
    const ok = await confirmSheet(t('Call {name}?', { name: pname }), p, t('Call now'));
    if (!ok) return;
    db.from('contact_events').insert({ listing_id: l.id, channel: 'call' }).then(() => {}, () => {});
    location.href = 'tel:' + p.replace(/[^\d+]/g, '');
  });
}
function reviewHtml(r, mine) {
  return `<div class="review"><div class="h"><span style="display:flex;gap:8px;align-items:center">${avatar(r.reviewer_name, null, 'sm')}<span><strong>${esc(r.reviewer_name || t('Customer'))}</strong>${r.verified_customer ? ` <span class="badge v" style="font-size:10.5px">${esc(t('Contacted via Servify'))}</span>` : ''}<br>${stars(r.rating)}</span></span><span style="color:var(--faint);font-size:12px">${esc(ago(r.created_at))}</span></div>
    ${r.comment ? `<div class="desc" style="font-size:14px;margin-top:6px">${esc(r.comment)}</div>` : ''}
    ${!mine ? `<a style="font-size:12px;color:var(--muted);text-decoration:underline" href="mailto:servify.my@gmail.com?subject=${encodeURIComponent('Report review ' + r.id)}&body=${encodeURIComponent('Review ID: ' + r.id + '\nWhy is this review false, defamatory or unlawful?\n')}">${esc(t('Report this review'))}</a>` : ''}
    ${r.provider_response ? `<div class="rp"><strong>${esc(t('Provider reply'))}:</strong> ${esc(r.provider_response)}</div>` : mine ? `<button class="btn sm" data-reply="${esc(r.id)}" style="margin-top:8px">${icon('chat', 'sm')}${esc(t('Reply publicly'))}</button>` : ''}</div>`;
}
async function reportListing(l, subject = 'listing') {
  const reasons = ['Scam or asked for money upfront', 'Fake or misleading listing', 'Didn’t show up / didn’t deliver', 'Rude or unsafe behaviour', 'Inappropriate content', 'Something else'];
  const v = await sheet(`<h2>${esc(t(subject === 'provider' ? 'Report provider' : 'Report listing'))}</h2><p class="sub">${esc(t('Our team reviews every report. The provider won’t know who reported.'))}</p>
    <div class="opts">${reasons.map((r, i) => `<label class="opt" style="font-weight:500"><input type="radio" name="rr" value="${i}" style="accent-color:var(--accent)"> ${esc(t(r))}</label>`).join('')}</div>
    <div class="field"><label for="rd">${esc(t('Details (optional)'))}</label><textarea class="input" id="rd" maxlength="1000" placeholder="${esc(t('What happened?'))}"></textarea></div>
    <div class="btns"><button class="btn" data-close>${esc(t('Cancel'))}</button><button class="btn primary" id="rsend">${esc(t('Send report'))}</button></div>`, {
    onOpen: (el, close) => { el.querySelector('#rsend').onclick = (e) => busy(e.currentTarget, async () => {
      const pick = el.querySelector('input[name=rr]:checked'); if (!pick) { toast(t('Choose a reason'), true); return; }
      const details = el.querySelector('#rd').value.trim() || null;\n      const { error } = await db.from('reports').insert({ listing_id: l.id, reason: reasons[+pick.value], details: subject === 'provider' ? `[Provider report · ${l.provider_name || 'provider'}] ${details || ''}` : details });
      if (error) { toast(friendlyError(error), true); return; }
      close('sent');
    }); },
  });
  if (v === 'sent') toast(t('Thanks — our team will review this report.'));
}
export async function blockUser(uid, name) {
  if (!S.user) return go('/auth');
  if (!(await confirmSheet(t('Block {name}?', { name }), t('You won’t see their listings any more. You can unblock them in Settings.'), t('Block'), true))) return false;
  const { error } = await db.from('user_blocks').insert({ blocker_id: S.user.id, blocked_id: uid });
  if (error && !/duplicate/i.test(error.message)) { toast(friendlyError(error), true); return false; }
  (S.blocked || (S.blocked = new Set())).add(uid);
  toast(t('Blocked')); return true;
}
async function writeReview(l) {
  if (!S.user) { sessionStorage.setItem('servify_after_auth', location.hash.slice(1)); return go('/auth'); }
  let rating = 0;
  const v = await sheet(`<h2>${esc(t('Rate this service'))}</h2><p class="sub">${esc(l.title)}</p>
    <div class="rate" id="rate">${[1, 2, 3, 4, 5].map((n) => `<button data-n="${n}" aria-label="${n}">★</button>`).join('')}</div>
    <div class="field"><label for="rc">${esc(t('Your review'))}</label><textarea class="input" id="rc" maxlength="1000" placeholder="${esc(t('How was the service? Was the provider on time and fair?'))}"></textarea></div>
    <div class="btns"><button class="btn" data-close>${esc(t('Cancel'))}</button><button class="btn primary" id="rvsend">${esc(t('Post review'))}</button></div>`, {
    onOpen: (el, close) => {
      el.querySelector('#rate').addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (!b) return; rating = +b.dataset.n; el.querySelectorAll('#rate button').forEach((x) => x.classList.toggle('on', +x.dataset.n <= rating)); });
      el.querySelector('#rvsend').onclick = (e) => busy(e.currentTarget, async () => {
        if (!rating) { toast(t('Tap the stars to rate'), true); return; }
        const fn = String((S.profile && S.profile.full_name) || '').trim().split(/\s+/); const shortName = fn[0] ? fn[0] + (fn[1] ? ' ' + fn[1][0].toUpperCase() + '.' : '') : null;
        const { error } = await db.from('reviews').insert({ listing_id: l.id, rating, comment: el.querySelector('#rc').value.trim() || null, reviewer_name: shortName });
        if (error) { toast(/duplicate|unique/i.test(error.message) ? t('You’ve already reviewed this listing.') : friendlyError(error), true); return; }
        close('ok');
      });
    },
  });
  if (v === 'ok') { toast(t('Thanks for your review!')); listing({ id: l.id }); }
}

/* ───────── Provider page ───────── */
export async function providerPage({ id }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return go('/', true);
  mount(`<div class="screen no-tabs">${header(t('Provider'))}<div class="pad"><div class="sk" style="height:120px"></div></div></div>`);
  const [pr, st, ls] = await Promise.all([
    db.rpc('get_public_provider_profile', { p_id: id }), db.rpc('get_provider_stats', { p_id: id }),
    db.from('listings').select(LISTING_COLS).eq('user_id', id).eq('status', 'active').order('created_at', { ascending: false }),
  ]);
  const p = pr.data, s = st.data || {}, list = ls.data || [];
  if (!list.length) { mount(`<div class="screen no-tabs">${header(t('Provider'))}<div class="empty"><div class="em">🫥</div><h3>${esc(t('No active services'))}</h3><p>${esc(t('This provider has no live listings right now.'))}</p></div></div>`); return; }
  const name = (p && p.business_name) || cleanName(list[0].provider_name) || t('Provider');
  const r = await ratingsFor(list.map((l) => l.id));
  const all = Object.values(r); const n = all.reduce((a, x) => a + x.n, 0); const avg = n ? all.reduce((a, x) => a + x.avg * x.n, 0) / n : 0;
  const app = mount(`<div class="screen no-tabs">${header(name, { right: `<button class="icon-btn" id="pmore" aria-label="${esc(t('More'))}">${icon('more')}</button>` })}
    ${p && p.cover_url ? `<div style="height:140px;margin:-8px 0 0;background:url('${esc(p.cover_url)}') center/cover"></div>` : ''}
    <div class="me-head" style="padding-top:14px">${avatar(name, p && p.avatar_url)}<div style="min-width:0"><h2>${esc(name)}</h2>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${s.verified ? `<span class="badge v">${icon('shield', 'sm')}${esc(t('IC verified'))}</span>` : ''}${s.founding ? `<span class="badge f">★ ${esc(t('Founding provider'))}</span>` : ''}${n ? `<span class="badge g">★ ${avg.toFixed(1)} (${n})</span>` : ''}</div></div></div>
    ${p && p.tagline ? `<p class="pad" style="margin:12px 0 0;font-weight:600">${esc(p.tagline)}</p>` : ''}
    <div class="stat-row"><div class="stat"><div class="v">${list.length}</div><div class="l">${esc(t('Services'))}</div></div><div class="stat"><div class="v">${n}</div><div class="l">${esc(t('Reviews'))}</div></div><div class="stat"><div class="v">${s.response_minutes != null ? (s.response_minutes < 60 ? s.response_minutes + 'm' : Math.round(s.response_minutes / 60) + 'h') : '—'}</div><div class="l">${esc(t('Reply time'))}</div></div></div>
    ${p && p.about ? `<div class="section pad"><h2 style="font-size:17px;margin-bottom:6px">${esc(t('About'))}</h2><div class="desc">${esc(p.about)}</div></div>` : ''}
    ${p && (p.service_area || p.city || p.years) ? `<div class="section pad"><dl class="kv">${p.service_area ? `<dt>${esc(t('Serves'))}</dt><dd>${esc(p.service_area)}</dd>` : ''}${p.city || p.state ? `<dt>${esc(t('Based in'))}</dt><dd>${esc([p.city, p.state].filter(Boolean).join(', '))}</dd>` : ''}${p.years ? `<dt>${esc(t('Experience'))}</dt><dd>${esc(t('{n} years', { n: p.years }))}</dd>` : ''}</dl></div>` : ''}
    <div class="section"><div class="section-h"><h2>${esc(t('Services'))}</h2></div><div class="grid2">${list.map((l) => card(l, r[l.id])).join('')}</div></div>
  </div>`);
  bindSaves(app);
  $('#pmore').onclick = async () => {
    const v = await optionsSheet('', [{ v: 'share', label: t('Share profile'), icon: 'share' }, ...(S.user && S.user.id !== id ? [{ v: 'block', label: t('Block this provider'), icon: 'block', danger: true }] : [])]);
    if (v === 'share') { const url = `${SITE}/provider-profile.html?id=${encodeURIComponent(id)}`; try { if (navigator.share) await navigator.share({ title: name, url }); else { await navigator.clipboard.writeText(url); toast(t('Link copied')); } } catch (e) {} }
    if (v === 'block') blockUser(id, name);
  };
}

/* ───────── Saved ───────── */
export async function saved() {
  const app = mount(`<div class="screen">${header(t('Saved'), { backBtn: false })}<div id="sv">${skeletonGrid(4)}</div></div>${tabs('saved')}`);
  bindSaves(app);
  const ids = [...S.saved];
  if (!ids.length) { $('#sv').innerHTML = `<div class="empty"><div class="em">🤍</div><h3>${esc(t('Nothing saved yet'))}</h3><p>${esc(t('Tap the heart on any service to keep it here.'))}</p><a class="btn primary" href="#/explore">${esc(t('Browse services'))}</a></div>`; return; }
  const { data } = await db.from('listings').select(LISTING_COLS).in('id', ids);
  const live = (data || []).filter((l) => l.status === 'active');
  const r = await ratingsFor(live.map((l) => l.id));
  $('#sv').innerHTML = live.length ? `<div class="grid2" style="padding-top:8px">${live.map((l) => card(l, r[l.id])).join('')}</div>${ids.length > live.length ? `<p class="pad" style="color:var(--muted);font-size:13px;margin-top:14px">${esc(t('{n} saved listings are no longer available.', { n: ids.length - live.length }))}</p>` : ''}`
    : `<div class="empty"><div class="em">🫥</div><h3>${esc(t('Your saved listings are no longer available'))}</h3><a class="btn primary" href="#/explore">${esc(t('Browse services'))}</a></div>`;
}
