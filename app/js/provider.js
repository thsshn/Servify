// Provider tools: become provider, my listings, create/edit listing (photos), leads, business profile, IC verification, plan
import { db, S, t, esc, icon, money, ago, mount, header, go, toast, sheet, confirmSheet, optionsSheet, busy, CATS, LOCS, catName, catEmoji, photoUrl, avatar, friendlyError, SITE, validPhoneMY, waLink, openExternal, bust, $ } from './core.js';
import { planLabel } from './account.js';

/* image helpers: resize + re-encode (also strips EXIF/GPS metadata) */
async function toJpeg(file, max = 1600, q = 0.85) {
  if (!/^image\//.test(file.type)) throw new Error(t('Please choose a photo.'));
  if (file.size > 25 * 1024 * 1024) throw new Error(t('That photo is too large.'));
  const bmp = await (window.createImageBitmap ? createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null) : null);
  const img = bmp || await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(t('Couldn’t read that photo.'))); i.src = URL.createObjectURL(file); });
  const w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', q));
}
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(16).padStart(2, '0')).join('');

async function ensureProviderRow() {
  if (S.provider) return;
  const nm = (S.profile && S.profile.full_name) || (S.user.email || '').split('@')[0];
  const { data } = await db.from('providers').upsert({ id: S.user.id, business_name: nm }).select('*').maybeSingle();
  S.provider = data || { id: S.user.id, business_name: nm };
}
function needProvider() {
  if (S.profile && S.profile.role === 'provider') return false;
  go('/become-provider', true); return true;
}

/* ───────── Become a provider ───────── */
export function becomeProvider() {
  if (S.profile && S.profile.role === 'provider') return go('/my-listings', true);
  mount(`<div class="screen no-tabs">${header(t('Offer your service'))}
    <div class="pad"><div style="font-size:64px;text-align:center;margin:6px 0">💼</div><h1 style="font-size:24px;text-align:center">${esc(t('Get customers near you'))}</h1>
    <p style="text-align:center;color:var(--muted)">${esc(t('Cleaners, tutors, technicians, caterers, makeup artists — if you offer a service, Servify brings you customers.'))}</p>
    <div class="list" style="margin:16px 0">
      ${['🆓|Free during our beta|No card, no payment. We\u2019ll tell you about pricing well before the beta ends.', '🛡️|Verified badge|Verify your MyKad once and stand out from the crowd.', '📞|Customers contact you directly|Use the phone or WhatsApp number on your listing.', '📈|See your results|Track views, leads and jobs won.'].map((s) => { const [e, a, b] = s.split('|'); return `<div class="row"><span class="ic" style="font-size:18px">${e}</span><span class="tx"><span class="t">${esc(t(a))}</span><span class="d" style="display:block;white-space:normal">${esc(t(b))}</span></span></div>`; }).join('')}
    </div>
    ${S.user ? `<form id="bf" novalidate><div class="group-label" style="padding:6px 0 10px">${esc(t('Your business'))}</div>
      <div class="field"><label for="bn">${esc(t('Business or display name'))}</label><input class="input" id="bn" maxlength="80" placeholder="${esc(t('e.g. Kak Ros Cleaning'))}" value="${esc((S.profile && S.profile.full_name) || '')}"><div class="hint">${esc(t('This is what customers see on your listings.'))}</div></div>
      <div class="field"><label for="ph">${esc(t('WhatsApp number'))}</label><input class="input" id="ph" type="tel" inputmode="tel" maxlength="16" placeholder="012-345 6789" value="${esc((S.profile && S.profile.phone) || '')}"><div class="hint">${esc(t('Customers contact you here. Only shown to signed-in users.'))}</div></div>
      <div class="field"><label for="ca">${esc(t('Main service'))}</label><select class="input" id="ca"><option value="">${esc(t('Choose a category'))}</option>${CATS.map((c) => `<option value="${c[0]}">${c[2]} ${esc(catName(c[0]))}</option>`).join('')}</select></div>
      <div class="field"><label for="lo">${esc(t('Where are you based?'))}</label><select class="input" id="lo"><option value="">${esc(t('Choose your area'))}</option>${LOCS.map((x) => `<option ${S.profile && S.profile.location === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <div class="err" id="ferr" role="alert"></div>
      <button class="btn primary block" id="go" type="submit">${esc(t('List my service free'))}</button></form>` : `<a class="btn primary block" href="#/auth?m=up&r=provider">${esc(t('Create a provider account'))}</a>`}
    <p class="fine">${esc(t('By continuing you agree to the Servify provider terms.'))} <a href="${location.origin}/provider-agreement.html" target="_blank" rel="noopener">${esc(t('Read the Service Provider Agreement'))}</a></p></div></div>`);
  const f = $('#bf');
  if (f) f.addEventListener('submit', (e) => {
    e.preventDefault(); const err = $('#ferr'); err.textContent = '';
    const bn = $('#bn').value.trim(), ph = $('#ph').value.trim(), ca = $('#ca').value, lo = $('#lo').value;
    if (bn.length < 2) { err.textContent = t('Enter your business or display name.'); return; }
    if (!validPhoneMY(ph)) { err.textContent = t('Enter a valid Malaysian phone number, e.g. 012-345 6789.'); return; }
    if (!ca) { err.textContent = t('Choose your main service.'); return; }
    if (!lo) { err.textContent = t('Choose your area.'); return; }
    busy($('#go'), async () => {
      const { error } = await db.rpc('become_provider', { p_business_name: bn, p_phone: ph, p_category: ca, p_location: lo });
      if (error) { err.textContent = friendlyError(error); return; }
      await window.__loadMe(); toast(t('You’re a provider now. Verify your MyKad so your listings can go live.')); go('/verify', true);
    });
  });
}

/* ───────── My listings ───────── */
const LISTING_DISCLOSURE_FIELDS = [
  ['Full price and extra charges', 'Harga penuh dan caj tambahan'],
  ['Payment method', 'Cara pembayaran'],
  ['Cancellation terms', 'Syarat pembatalan'],
  ['Estimated service time', 'Anggaran masa perkhidmatan'],
  ['Required safety/health certificate (or N/A)', 'Sijil keselamatan/kesihatan yang diperlukan (atau N/A)']
];
function withListingDisclosureTemplate(description) {
  const lines = String(description || '').split(/\r?\n/);
  const lower = lines.map((x) => x.trim().toLowerCase());
  const missing = LISTING_DISCLOSURE_FIELDS.filter((labels) => !labels.some((label) => {
    const prefix = label.toLowerCase() + ':';
    return lower.some((line) => line.startsWith(prefix));
  }));
  if (!missing.length) return description;
  const langIndex = S.lang === 'ms' ? 1 : 0;
  return [String(description || '').trim(), ...missing.map((labels) => labels[langIndex] + ': ')].filter(Boolean).join('\n');
}
function listingDisclosureComplete(description) {
  const lines = String(description || '').split(/\r?\n/).map((x) => x.trim().toLowerCase());
  return LISTING_DISCLOSURE_FIELDS.every((labels) => labels.some((label) => {
    const prefix = label.toLowerCase() + ':';
    return lines.some((line) => line.startsWith(prefix) && line.slice(prefix.length).trim());
  }));
}
const ST = { active: 'Live', pending: 'In review', rejected: 'Needs changes', suspended: 'Suspended', paused: 'Paused' };
export async function myListings() {
  if (needProvider()) return;
  mount(`<div class="screen no-tabs">${header(t('My listings'), { right: `<a class="icon-btn" href="#/listing-edit/new" aria-label="${esc(t('New listing'))}">${icon('plus')}</a>` })}<div id="kycb"></div><div id="ml" class="stack" style="padding-top:8px"></div></div>`);
  const [{ data, error }, kyc] = await Promise.all([
    db.from('listings').select('id,title,price,status,photos,category,view_count,suspension_reason,updated_at,location').eq('user_id', S.user.id).order('created_at', { ascending: false }),
    db.from('provider_verifications').select('status').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(1),
  ]);
  if (error) { $('#ml').innerHTML = `<div class="empty"><h3>${esc(friendlyError(error))}</h3></div>`; return; }
  const ks = kyc.data && kyc.data[0] && kyc.data[0].status;
  if (ks !== 'approved') $('#kycb').innerHTML = `<a class="banner ${ks === 'pending' ? 'info' : 'warn'}" href="#/verify" style="text-decoration:none">${icon('shield')}<span>${esc(ks === 'pending' ? t('Your IC is being checked. Listings go live once it’s approved (usually within 24 hours).') : t('Verify your IC so your listings can go live. It takes 2 minutes.'))}</span></a>`;
  const list = data || [];
  $('#ml').innerHTML = list.length ? list.map((l) => `<div class="lrow" style="align-items:flex-start"><a href="#/listing/${esc(l.id)}" class="ph">${(l.photos || [])[0] ? `<img src="${esc(photoUrl(l.photos[0]))}" alt="">` : catEmoji(l.category)}</a>
      <div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;gap:6px"><a href="#/listing/${esc(l.id)}" class="t" style="text-decoration:none">${esc(l.title)}</a><button class="icon-btn" style="width:32px;height:32px;margin:-6px -6px 0 0" data-lm="${esc(l.id)}" data-st="${esc(l.status)}" aria-label="${esc(t('Options'))}">${icon('more', 'sm')}</button></div>
      <div class="m">${esc(money(l.price))} · ${esc(l.location || '')}</div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><span class="status-pill st-${esc(l.status)}">${esc(t(ST[l.status] || l.status))}</span><span class="m" style="margin:0">${icon('eye', 'sm')} ${l.view_count || 0}</span></div>
      ${l.suspension_reason && ['rejected', 'suspended'].includes(l.status) ? `<div class="banner bad" style="margin:8px 0 0;padding:8px 10px;font-size:12.5px">${esc(l.suspension_reason)}</div>` : ''}</div></div>`).join('')
    : `<div class="empty"><div class="em">📋</div><h3>${esc(t('No listings yet'))}</h3><p>${esc(t('Create your first listing. Add clear photos and a fair starting price.'))}</p><a class="btn primary" href="#/listing-edit/new">${esc(t('Create listing'))}</a></div>`;
  $('#ml').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-lm]'); if (!b) return;
    const id = b.dataset.lm, st = b.dataset.st;
    const v = await optionsSheet('', [
      { v: 'edit', label: t('Edit'), icon: 'edit' },
      ...(st === 'active' ? [{ v: 'pause', label: t('Pause (hide from customers)'), icon: 'pause' }] : []),
      ...(st === 'paused' ? [{ v: 'resume', label: t('Resume'), icon: 'play' }] : []),
      ...(st === 'rejected' ? [{ v: 'resubmit', label: t('Send for review again'), icon: 'check' }] : []),
      { v: 'delete', label: t('Delete'), icon: 'trash', danger: true },
    ]);
    if (v === 'edit') go('/listing-edit/' + id);
    const upd = async (status, msg) => { const { error: er } = await db.from('listings').update({ status }).eq('id', id); if (er) toast(friendlyError(er), true); else { toast(msg); bust('home'); myListings(); } };
    if (v === 'pause') upd('paused', t('Paused'));
    if (v === 'resume') upd('active', t('Live again'));
    if (v === 'resubmit') upd('pending', t('Sent for review'));
    if (v === 'delete' && (await confirmSheet(t('Delete this listing?'), t('It will be removed permanently, including its photos and reviews.'), t('Delete'), true))) {
      const { data: row } = await db.from('listings').select('photos').eq('id', id).maybeSingle();
      const { error: er } = await db.from('listings').delete().eq('id', id);
      if (er) { toast(friendlyError(er), true); return; }
      if (row && row.photos && row.photos.length) db.storage.from('provider-media').remove(row.photos).catch(() => {});
      toast(t('Deleted')); bust('home'); myListings();
    }
  });
}

/* ───────── Create / edit listing ───────── */
export async function editListing({ id }) {
  if (needProvider()) return;
  await ensureProviderRow();
  const isNew = id === 'new';
  let l = { title: '', category: (S.provider && S.provider.category) || '', price: '', description: '', location: (S.profile && S.profile.location) || (S.provider && S.provider.city) || '', phone: (S.provider && S.provider.phone) || (S.profile && S.profile.phone) || '', provider_name: (S.provider && S.provider.business_name) || (S.profile && S.profile.full_name) || '', photos: [] };
  if (!isNew) {
    const { data, error } = await db.from('listings').select('*').eq('id', id).eq('user_id', S.user.id).maybeSingle();
    if (error || !data) { toast(t('Listing not found'), true); return go('/my-listings', true); }
    l = data;
  }
  let photos = [...(l.photos || [])]; const removed = [];
  mount(`<div class="screen no-tabs">${header(isNew ? t('New listing') : t('Edit listing'))}<form class="pad" id="f" novalidate style="padding-top:6px">
    ${S.kyc !== 'approved' ? `<div class="banner warn" style="margin:0 0 14px">${icon('shield')}<span>${esc(S.kyc === 'pending' ? t('Your account isn\u2019t active yet. You can prepare listings now — they go live after we approve your MyKad.') : t('Your account isn\u2019t active yet. Verify your MyKad first — listings only go live after we approve it.'))} ${S.kyc === 'pending' ? '' : `<a class="link" href="#/verify">${esc(t('Verify now'))}</a>`}</span></div>` : ''}
    ${!isNew && l.status === 'active' ? `<div class="banner info" style="margin:0 0 14px">${icon('info')}<span>${esc(t('Changing the text, price or photos sends your listing for a quick review before it’s live again.'))}</span></div>` : ''}
    <div class="field"><label>${esc(t('Photos'))} <span style="font-weight:500;color:var(--muted)">(${esc(t('up to 8'))})</span></label><div class="photos" id="ph"></div><div class="hint">${esc(t('Real photos of your work get 3× more enquiries. No contact details or watermarks with phone numbers.'))}</div><input type="file" id="pick" accept="image/*" multiple hidden></div>
    <div class="field"><label for="ti">${esc(t('Title'))}</label><input class="input" id="ti" maxlength="90" value="${esc(l.title)}" placeholder="${esc(t('e.g. Aircond servicing & chemical wash — Shah Alam'))}"><div class="hint" id="tic"></div></div>
    <div class="field"><label for="ca">${esc(t('Category'))}</label><select class="input" id="ca"><option value="">${esc(t('Choose a category'))}</option>${CATS.map((c) => `<option value="${c[0]}" ${l.category === c[0] ? 'selected' : ''}>${c[2]} ${esc(catName(c[0]))}</option>`).join('')}<option value="__new" ${l.suggested_category ? 'selected' : ''}>➕ ${esc(t('My service isn’t listed – suggest a category'))}</option></select>
      <input class="input" id="sc" maxlength="40" style="margin-top:8px;${l.suggested_category ? '' : 'display:none'}" placeholder="${esc(t('e.g. Car detailing'))}" value="${esc(l.suggested_category || '')}"><div class="hint" id="sch" style="${l.suggested_category ? '' : 'display:none'}">${esc(t('Our team will review it and add the category, or move you to the closest one.'))}</div></div>
    <div class="field"><label for="pr">${esc(t('Starting price (RM)'))}</label><input class="input" id="pr" inputmode="decimal" maxlength="9" value="${esc(l.price == null ? '' : l.price)}" placeholder="${esc(t('e.g. 80'))}"><div class="hint">${esc(t('The lowest price a customer would pay. You can give exact quotes on WhatsApp.'))}</div></div>
    <div class="field"><label for="de">${esc(t('Description'))}</label><textarea class="input" id="de" maxlength="3000" style="min-height:160px" placeholder="${esc(t('Complete the full price, payment method, cancellation terms, estimated service time, and required certificate (or N/A).'))}">${esc(withListingDisclosureTemplate(l.description || ''))}</textarea><div class="hint" id="dec"></div></div>
    <div class="field"><label for="lo">${esc(t('Area'))}</label><select class="input" id="lo"><option value="">${esc(t('Choose your area'))}</option>${LOCS.map((x) => `<option ${l.location === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}${l.location && !LOCS.includes(l.location) ? `<option selected>${esc(l.location)}</option>` : ''}</select></div>
    <div class="field"><label for="pn">${esc(t('Business or display name'))}</label><input class="input" id="pn" maxlength="80" value="${esc(l.provider_name || '')}"></div>
    <div class="field"><label for="ph2">${esc(t('WhatsApp / phone number'))}</label><input class="input" id="ph2" type="tel" inputmode="tel" maxlength="16" value="${esc(l.phone || '')}" placeholder="012-345 6789"><div class="hint">${esc(t('Only shown to signed-in customers.'))}</div></div>
    <div class="err" id="ferr" role="alert"></div>
    <button class="btn primary block" id="save" type="submit">${esc(isNew ? t('Submit for review') : t('Save changes'))}</button>
    <p class="fine">${esc(t('Every listing is checked by our team, usually within a few hours.'))}</p></form></div>`);
  const drawPhotos = () => {
    $('#ph').innerHTML = photos.map((p, i) => `<div class="ph"><img src="${esc(p.blobUrl || photoUrl(p))}" alt="">${i === 0 ? `<span class="cover">${esc(t('Cover'))}</span>` : ''}<button type="button" class="x" data-rm="${i}" aria-label="${esc(t('Remove photo'))}">${icon('x', 'sm')}</button></div>`).join('')
      + (photos.length < 8 ? `<button type="button" class="ph add" id="addph">${icon('camera')}<span>${esc(t('Add'))}</span></button>` : '');
    const a = $('#addph'); if (a) a.onclick = () => $('#pick').click();
  };
  drawPhotos();
  $('#ph').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; const [r] = photos.splice(+b.dataset.rm, 1); if (typeof r === 'string') removed.push(r); drawPhotos(); });
  $('#pick').onchange = async (e) => {
    const files = [...e.target.files].slice(0, 8 - photos.length); e.target.value = '';
    for (const f of files) {
      try { const blob = await toJpeg(f); photos.push({ blob, blobUrl: URL.createObjectURL(blob) }); } catch (er) { toast(er.message, true); }
    }
    drawPhotos();
  };
  const counter = (inp, out, max) => { const u = () => { $(out).textContent = `${$(inp).value.length}/${max}`; }; $(inp).addEventListener('input', u); u(); };
  counter('#ti', '#tic', 90); counter('#de', '#dec', 3000);
  $('#ca').addEventListener('change', () => { const on = $('#ca').value === '__new'; $('#sc').style.display = $('#sch').style.display = on ? '' : 'none'; if (on) $('#sc').focus(); });
  $('#f').addEventListener('submit', (e) => {
    e.preventDefault(); const err = $('#ferr'); err.textContent = '';
    const v = { title: $('#ti').value.trim().replace(/\s+/g, ' '), category: $('#ca').value, price: $('#pr').value.trim().replace(/[^\d.]/g, ''), description: $('#de').value.trim(), location: $('#lo').value, provider_name: $('#pn').value.trim(), phone: $('#ph2').value.trim() };
    const bad = (m, el) => { err.textContent = m; if (el) $(el).focus(); };
    if (v.title.length < 8) return bad(t('Give your listing a clear title (at least 8 characters).'), '#ti');
    if (!v.category) return bad(t('Choose a category.'), '#ca');
    v.suggested_category = null;
    if (v.category === '__new') { const sc = $('#sc').value.trim().replace(/\s+/g, ' '); if (sc.length < 2) return bad(t('Type the category you want.'), '#sc'); v.category = 'Other'; v.suggested_category = sc; }
    if (v.price && (isNaN(+v.price) || +v.price < 0 || +v.price > 1000000)) return bad(t('Enter a valid price.'), '#pr');
    if (v.description.length < 30) return bad(t('Describe your service in a bit more detail (at least 30 characters).'), '#de');
    if (!listingDisclosureComplete(v.description)) return bad(t('Complete all five required service details in the description.'), '#de');
    if (!v.location) return bad(t('Choose your area.'), '#lo');
    if (v.provider_name.length < 2) return bad(t('Enter your business or display name.'), '#pn');
    if (!validPhoneMY(v.phone)) return bad(t('Enter a valid Malaysian phone number, e.g. 012-345 6789.'), '#ph2');
    if (/(https?:\/\/|www\.)/i.test(v.title + ' ' + v.description)) return bad(t('Please remove website links from the title and description.'));
    busy($('#save'), async () => {
      // upload new photos first
      const final = [];
      for (const p of photos) {
        if (typeof p === 'string') { final.push(p); continue; }
        const path = `listings/${S.user.id}/${rid()}.jpg`;
        const { error: ue } = await db.storage.from('provider-media').upload(path, p.blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
        if (ue) { err.textContent = t('Photo upload failed: {m}', { m: friendlyError(ue) }); return; }
        final.push(path);
      }
      const row = { ...v, price: v.price === '' ? null : +v.price, photos: final };
      let res;
      if (isNew) res = await db.from('listings').insert({ ...row, user_id: S.user.id }).select('id').single();
      else {
        const update = { ...row };
        if (['active', 'rejected'].includes(l.status)) update.status = 'pending';
        res = await db.from('listings').update(update).eq('id', id).select('id').single();
      }
      if (res.error) { err.textContent = friendlyError(res.error); return; }
      if (removed.length) db.storage.from('provider-media').remove(removed).catch(() => {});
      if (!S.provider.phone && v.phone) db.from('providers').update({ phone: v.phone }).eq('id', S.user.id).then(() => {});
      bust('home');
      toast(isNew || ['rejected', 'active', 'paused'].includes(l.status) ? t('Submitted! We’ll notify you when it’s live.') : t('Saved'));
      go('/my-listings', true);
    });
  });
}

/* ───────── Leads ───────── */
const LEAD_ST = [['new', 'New'], ['replied', 'Replied'], ['won', 'Got the job'], ['lost', 'Didn’t work out']];
export async function leads() {
  if (needProvider()) return;
  mount(`<div class="screen no-tabs">${header(t('Customer leads'))}<div class="chips" id="lf" style="padding-top:4px">${[['all', 'All'], ...LEAD_ST].map((s, i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-f="${s[0]}">${esc(t(s[1]))}</button>`).join('')}</div><div id="ll" style="padding-top:10px"></div></div>`);
  const { data, error } = await db.from('contacts').select('id,name,email,subject,message,status,created_at,listing_id,user_id,responded_at').eq('provider_user_id', S.user.id).order('created_at', { ascending: false }).limit(200);
  if (error) { $('#ll').innerHTML = `<div class="empty"><h3>${esc(friendlyError(error))}</h3></div>`; return; }
  let f = 'all'; const rows = data || [];
  const { data: convs } = await db.rpc('my_conversations');
  const convFor = (c) => (convs || []).find((x) => x.role === 'provider' && x.listing_id === c.listing_id && x.other_id === c.user_id);
  const won = rows.filter((r) => r.status === 'won').length;
  const draw = () => {
    const list = rows.filter((r) => f === 'all' || (r.status || 'new') === f);
    $('#ll').innerHTML = (rows.length ? `<div class="stat-row" style="padding-top:0;margin-bottom:12px"><div class="stat"><div class="v">${rows.length}</div><div class="l">${esc(t('Total'))}</div></div><div class="stat"><div class="v">${rows.filter((r) => r.status === 'new').length}</div><div class="l">${esc(t('New'))}</div></div><div class="stat"><div class="v">${won}</div><div class="l">${esc(t('Jobs won'))}</div></div></div>` : '')
      + (list.length ? list.map((c) => { const cv = convFor(c); return `<div class="lead"><div class="h"><div><strong>${esc(c.name || t('Customer'))}</strong><div style="font-size:12px;color:var(--muted)">${esc(ago(c.created_at))} · ${esc((c.subject || '').replace(/^App chat:\s*/, ''))}</div></div><span class="status-pill ${c.status === 'won' ? 'st-active' : c.status === 'new' ? 'st-pending' : 'st-paused'}">${esc(t((LEAD_ST.find((s) => s[0] === (c.status || 'new')) || LEAD_ST[0])[1]))}</span></div>
        ${c.message ? `<div class="msg">${esc(c.message)}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap">${c.email ? `<a class="btn sm" href="mailto:${esc(c.email)}">${esc(t('Email'))}</a>` : ''}<button class="btn sm" data-ls="${esc(c.id)}">${esc(t('Update status'))}</button></div></div>`; }).join('')
      : `<div class="empty"><div class="em">📭</div><h3>${esc(t('No leads here yet'))}</h3><p>${esc(t('When customers contact you, they show up here. Good photos and fast replies bring more leads.'))}</p></div>`);
  };
  draw();
  $('#lf').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; f = b.dataset.f; document.querySelectorAll('#lf .chip').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
  $('#ll').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ls]'); if (!b) return;
    const v = await optionsSheet(t('Update status'), LEAD_ST.map((s) => ({ v: s[0], label: t(s[1]) })));
    if (!v) return;
    const { error: er } = await db.from('contacts').update({ status: v }).eq('id', b.dataset.ls);
    if (er) { toast(friendlyError(er), true); return; }
    const r = rows.find((x) => x.id === b.dataset.ls); if (r) r.status = v; draw(); toast(t('Updated'));
  });
}

/* ───────── Business profile ───────── */
export async function business() {
  if (needProvider()) return;
  await ensureProviderRow();
  const p = S.provider || {};
  mount(`<div class="screen no-tabs">${header(t('Business profile'))}<form class="pad" id="f" novalidate style="padding-top:6px">
    <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px"><span id="av">${avatar(p.business_name, p.avatar_url)}</span><button type="button" class="btn sm" id="avb">${icon('camera', 'sm')}${esc(t('Change photo'))}</button><input type="file" id="avf" accept="image/*" hidden></div>
    <div class="field"><label for="bn">${esc(t('Business name'))}</label><input class="input" id="bn" maxlength="80" value="${esc(p.business_name || '')}"></div>
    <div class="field"><label for="tg">${esc(t('Tagline'))}</label><input class="input" id="tg" maxlength="100" value="${esc(p.tagline || '')}" placeholder="${esc(t('e.g. Same-day aircond service in Klang Valley'))}"></div>
    <div class="field"><label for="ab">${esc(t('About you'))}</label><textarea class="input" id="ab" maxlength="1500" placeholder="${esc(t('Your experience, what makes you different, certifications…'))}">${esc(p.about || '')}</textarea></div>
    <div class="field"><label for="sa">${esc(t('Areas you serve'))}</label><input class="input" id="sa" maxlength="150" value="${esc(p.service_area || '')}" placeholder="${esc(t('e.g. Shah Alam, Klang, Subang'))}"></div>
    <div style="display:flex;gap:10px"><div class="field" style="flex:1"><label for="ct">${esc(t('City'))}</label><input class="input" id="ct" maxlength="60" value="${esc(p.city || '')}"></div><div class="field" style="width:110px"><label for="yr">${esc(t('Years'))}</label><input class="input" id="yr" inputmode="numeric" maxlength="2" value="${esc(p.years || '')}"></div></div>
    <div class="field"><label for="ph">${esc(t('Business phone'))}</label><input class="input" id="ph" type="tel" maxlength="16" value="${esc(p.phone || '')}"></div>
    <div class="err" id="ferr"></div><button class="btn primary block" id="save">${esc(t('Save'))}</button></form></div>`);
  let avatarUrl = p.avatar_url || null;
  $('#avb').onclick = () => $('#avf').click();
  $('#avf').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const blob = await toJpeg(f, 600, 0.85); const path = `avatars/${S.user.id}/${rid()}.jpg`;
      const { error } = await db.storage.from('provider-media').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw error;
      avatarUrl = db.storage.from('provider-media').getPublicUrl(path).data.publicUrl;
      $('#av').innerHTML = avatar('', avatarUrl); toast(t('Photo ready — tap Save'));
    } catch (er) { toast(friendlyError(er), true); }
  };
  $('#f').addEventListener('submit', (e) => {
    e.preventDefault(); const err = $('#ferr'); err.textContent = '';
    const v = { business_name: $('#bn').value.trim(), tagline: $('#tg').value.trim() || null, about: $('#ab').value.trim() || null, service_area: $('#sa').value.trim() || null, city: $('#ct').value.trim() || null, years: $('#yr').value ? Math.min(80, parseInt($('#yr').value, 10) || 0) : null, phone: $('#ph').value.trim() || null, avatar_url: avatarUrl };
    if (v.business_name.length < 2) { err.textContent = t('Enter your business name.'); return; }
    if (v.phone && !validPhoneMY(v.phone)) { err.textContent = t('Enter a valid Malaysian phone number, e.g. 012-345 6789.'); return; }
    if (/(https?:\/\/|www\.)/i.test((v.about || '') + (v.tagline || ''))) { err.textContent = t('Please remove website links from your profile text.'); return; }
    busy($('#save'), async () => {
      const { data, error } = await db.from('providers').update(v).eq('id', S.user.id).select('*').maybeSingle();
      if (error) { err.textContent = friendlyError(error); return; }
      S.provider = data || { ...p, ...v }; toast(t('Saved')); go('/me', true);
    });
  });
}

/* ───────── IC verification ───────── */
export async function verify() {
  if (needProvider()) return;
  const { data } = await db.from('provider_verifications').select('status,reject_reason,created_at,provider_type').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(1);
  const last = data && data[0];
  S.kyc = (last && last.status) || 'none';
  if (last && last.status === 'approved') {
    mount(`<div class="screen no-tabs">${header(t('IC verification'))}<div class="empty"><div class="em">✅</div><h3>${esc(t('You’re verified'))}</h3><p>${esc(t('Your listings show the green Verified badge.'))}</p><a class="btn primary" href="#/my-listings">${esc(t('My listings'))}</a></div></div>`); return;
  }
  if (last && last.status === 'pending') {
    mount(`<div class="screen no-tabs">${header(t('IC verification'))}<div class="empty"><div class="em">⏳</div><h3>${esc(t('We’re checking your IC'))}</h3><p>${esc(t('Submitted {when}. This usually takes less than 24 hours. We’ll notify you.', { when: ago(last.created_at) }))}</p><a class="btn" href="#/my-listings">${esc(t('My listings'))}</a></div></div>`); return;
  }
  const md = (S.user && S.user.user_metadata) || {};
  let type = md.provider_type === 'business' ? 'business' : 'individual'; const files = {};
  const draw = () => {
    mount(`<div class="screen no-tabs">${header(t('Verify your identity'))}<form class="pad" id="f" novalidate style="padding-top:6px">
      ${last && last.status === 'rejected' ? `<div class="banner bad" style="margin:0 0 14px">${icon('info')}<span><strong>${esc(t('Last attempt wasn’t approved:'))}</strong> ${esc(last.reject_reason || '')}</span></div>` : ''}
      <p style="color:var(--muted);margin-top:0">${esc(t('Customers trust verified providers. Your documents are encrypted, only seen by Servify admins, and deleted after review.'))}</p>
      <div class="field"><label>${esc(t('I am registering as'))}</label><div class="seg" id="ty"><button type="button" class="${type === 'individual' ? 'on' : ''}" data-t="individual">${esc(t('Individual / freelancer'))}</button><button type="button" class="${type === 'business' ? 'on' : ''}" data-t="business">${esc(t('Registered business'))}</button></div></div>
      <div class="field"><label for="fn">${esc(t('Full name (as on MyKad)'))}</label><input class="input" id="fn" maxlength="120" autocomplete="name" autocapitalize="characters" value="${esc((S.profile && S.profile.full_name) || '')}"></div>
      <div class="field"><label for="ic">${esc(t('MyKad number'))}</label><input class="input" id="ic" inputmode="numeric" maxlength="14" placeholder="900101-08-1234" autocomplete="off"></div>
      ${type === 'business' ? `<div class="field"><label for="bn">${esc(t('Business name (as registered with SSM)'))}</label><input class="input" id="bn" maxlength="150" value="${esc((S.provider && S.provider.business_name) || md.business_name || '')}"></div><div class="field"><label for="ssm">${esc(t('SSM registration number'))}</label><input class="input" id="ssm" maxlength="20" placeholder="202601234567"></div>` : ''}
      ${up('front', t('MyKad — front'))}${up('back', t('MyKad — back'))}${type === 'individual' ? up('selfie', t('Selfie holding your MyKad'), true) : up('ssm', t('SSM certificate or business profile'), false, true)}
      <label class="check" style="margin:6px 0 14px"><input type="checkbox" id="cons"> <span>${esc(t('I confirm these documents are mine and genuine, and I consent to Servify checking them to verify my identity under the PDPA 2010.'))}</span></label>
      <div class="err" id="ferr"></div><button class="btn primary block" id="send">${esc(t('Submit for verification'))}</button></form></div>`);
    $('#ty').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b && b.dataset.t !== type) { type = b.dataset.t; draw(); } });
    document.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => $('#f-' + b.dataset.up).click()));
    document.querySelectorAll('input[type=file][data-k]').forEach((inp) => (inp.onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return; const k = inp.dataset.k;
      try {
        files[k] = f.type === 'application/pdf' ? (f.size > 10 * 1024 * 1024 ? (() => { throw new Error(t('PDF must be under 10 MB.')); })() : f) : await toJpeg(f, 2000, 0.9);
        const lbl = document.querySelector(`[data-up="${k}"] .st`); if (lbl) { lbl.textContent = '✓ ' + t('Added'); lbl.style.color = 'var(--green)'; }
      } catch (er) { toast(er.message, true); }
    }));
    $('#ic').addEventListener('input', (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 12); e.target.value = d.length > 8 ? `${d.slice(0, 6)}-${d.slice(6, 8)}-${d.slice(8)}` : d.length > 6 ? `${d.slice(0, 6)}-${d.slice(6)}` : d; });
    $('#f').addEventListener('submit', (e) => {
      e.preventDefault(); const err = $('#ferr'); err.textContent = '';
      const fn = $('#fn').value.trim(), ic = $('#ic').value.replace(/\D/g, '');
      if (fn.length < 3) { err.textContent = t('Enter your full name exactly as on your MyKad.'); return; }
      if (ic.length !== 12) { err.textContent = t('MyKad number must be 12 digits.'); return; }
      const need = ['front', 'back', type === 'individual' ? 'selfie' : 'ssm'];
      if (need.some((k) => !files[k])) { err.textContent = t('Please add all the photos.'); return; }
      if (type === 'business' && (!$('#bn').value.trim() || !$('#ssm').value.trim())) { err.textContent = t('Enter your business name and SSM number.'); return; }
      if (!$('#cons').checked) { err.textContent = t('Please tick the consent box.'); return; }
      busy($('#send'), async () => {
        const paths = {};
        for (const k of need) {
          const pdf = files[k].type === 'application/pdf';
          const path = `${S.user.id}/${k}-${rid()}.${pdf ? 'pdf' : 'jpg'}`;
          const { error: ue } = await db.storage.from('kyc-docs').upload(path, files[k], { contentType: pdf ? 'application/pdf' : 'image/jpeg', upsert: false });
          if (ue) { err.textContent = t('Upload failed: {m}', { m: friendlyError(ue) }); return; }
          paths[k] = path;
        }
        const row = { user_id: S.user.id, provider_type: type, full_name: fn, ic_number: ic, front_path: paths.front, back_path: paths.back, selfie_path: paths.selfie || null, ssm_path: paths.ssm || null, business_name: type === 'business' ? $('#bn').value.trim() : null, ssm_number: type === 'business' ? $('#ssm').value.trim() : null };
        const { error: ie } = await db.from('provider_verifications').insert(row);
        if (ie) { err.textContent = friendlyError(ie); return; }
        S.kyc = 'pending'; toast(t('Submitted! We’ll let you know within 24 hours.')); verify();
      });
    });
  };
  const up = (k, label, selfie, pdf) => `<div class="field"><button type="button" class="row card" data-up="${k}" style="border-radius:12px"><span class="ic">${icon('camera')}</span><span class="tx"><span class="t">${esc(label)}</span><span class="d st" style="display:block">${esc(t('Tap to take or choose a photo'))}</span></span></button><input type="file" id="f-${k}" data-k="${k}" accept="image/*${pdf ? ',application/pdf' : ''}" ${selfie ? 'capture="user"' : ''} hidden></div>`;
  draw();
}

/* ───────── Plan ───────── */
export async function plan() {
  if (needProvider()) return;
  const p = S.profile || {};
  mount(`<div class="screen no-tabs">${header(t('Plan & beta'))}
    ${S.kyc !== 'approved' ? `<div class="banner warn" style="margin:6px 16px 0">${icon('shield')}<span>${esc(t('Servify is free during our beta, until at least 31 May 2027.'))}</span></div>` : ''}
    <div class="plan" style="margin-top:6px"><div><div class="l">${esc(t('Current plan'))}</div><div class="v">${esc(S.kyc === 'approved' ? t('Free during beta') : planLabel(p))}</div></div><span style="font-size:30px">⭐</span></div>
    <div class="list" style="margin-top:14px">
      <div class="row"><span class="tx"><span class="t">Servify Provider</span><span class="d" style="display:block;white-space:normal">${esc(t('Free during beta · verified badge after approval · up to 30 listings'))}</span></span></div>
    </div>
    <div class="pad" style="margin-top:16px"><p class="fine">${esc(t('Nothing to pay. Before any fee starts, we\u2019ll email you the price and the date at least 30 days ahead.'))}</p></div></div>`);
}
