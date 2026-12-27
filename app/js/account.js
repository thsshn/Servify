// Me tab, profile, settings, help & support, safety, blocked users, my enquiries
import { db, S, t, esc, icon, ago, mount, tabs, header, go, toast, sheet, confirmSheet, optionsSheet, busy, avatar, friendlyError, setLang, LOCS, SITE, validPhoneMY, $, isNative } from './core.js';

const row = (href, ic, title, desc = '', extra = '') => `<a class="row" href="${href}" ${/^https?:/.test(href) ? 'target="_blank" rel="noopener"' : ''}><span class="ic">${icon(ic)}</span><span class="tx"><span class="t">${esc(title)}</span>${desc ? `<span class="d" style="display:block">${esc(desc)}</span>` : ''}</span>${extra}${icon('chev', 'sm chev')}</a>`;
const btnRow = (id, ic, title, cls = '') => `<button class="row ${cls}" id="${id}"><span class="ic">${icon(ic)}</span><span class="tx"><span class="t">${esc(title)}</span></span></button>`;

export async function me() {
  if (!S.user) {
    mount(`<div class="screen">${header(t('Me'), { backBtn: false })}
      <div class="empty" style="padding-top:28px"><div class="em">👋</div><h3>${esc(t('Sign in to Servify'))}</h3><p>${esc(t('Save services, contact providers and get updates on your requests.'))}</p>
      <a class="btn primary block" href="#/auth">${esc(t('Sign in'))}</a><a class="btn block" href="#/auth?m=up" style="margin-top:10px">${esc(t('Create an account'))}</a></div>
      <div class="group-label">${esc(t('More'))}</div><div class="list">${row('#/safety', 'shield', t('Safety tips'))}${langRow()}${row('#/about', 'info', t('About Servify'))}</div>
    </div>${tabs('me')}`);
    bindLang(); return;
  }
  const p = S.profile || {}, isProv = p.role === 'provider', staff = ['admin', 'moderator'].includes(p.role);
  const name = (isProv && S.provider && S.provider.business_name) || p.full_name || S.user.email;
  mount(`<div class="screen">${header(t('Me'), { backBtn: false, right: `<a class="icon-btn" href="#/settings" aria-label="${esc(t('Settings'))}">${icon('more')}</a>` })}
    <a class="me-head" href="#/me/edit" style="text-decoration:none">${avatar(name, S.provider && S.provider.avatar_url)}<div style="flex:1;min-width:0"><h2 style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(name)}</h2><div style="color:var(--muted);font-size:13.5px">${esc(S.user.email)}</div>
      <div style="margin-top:4px;display:flex;gap:6px"><span class="badge g">${esc(isProv ? t('Provider') : staff ? t('Staff') : t('Customer'))}</span>${isProv && S.kyc !== 'approved' ? `<span class="badge p">${esc(S.kyc === 'pending' ? t('Awaiting approval') : t('Not active'))}</span>` : ''}${p.phone_verified_at ? `<span class="badge v">${icon('check', 'sm')}${esc(t('Phone verified'))}</span>` : ''}</div></div>${icon('chev')}</a>
    ${isProv ? `<div id="provbox"></div>` : `<a class="plan" href="#/become-provider" style="text-decoration:none;background:linear-gradient(135deg,#e8521a,#f08a4b)"><div><div class="l">${esc(t('Earn with Servify'))}</div><div class="v">${esc(t('Offer your service'))}</div></div>${icon('chev')}</a>`}
    <div class="group-label">${esc(t('Activity'))}</div>
    <div class="list">${row('#/saved', 'heart', t('Saved'), t('{n} services', { n: S.saved.size }))}${row('#/enquiries', 'inbox', t('My enquiries'), t('Requests you’ve sent to providers'))}${row('#/notifications', 'bell', t('Notifications'))}</div>
    ${isProv ? `<div class="group-label">${esc(t('My business'))}</div><div class="list">${row('#/my-listings', 'list', t('My listings'))}${row('#/leads', 'inbox', t('Customer leads'))}${row('#/business', 'store', t('Business profile'))}${row('#/verify', 'shield', t('IC verification'))}${row('#/plan', 'card', t('Plan & beta'))}</div>` : ''}
    ${staff ? `<div class="group-label">${esc(t('Staff'))}</div><div class="list">${row(SITE + '/admin.html', 'shield', t('Open admin console'), t('Opens in your browser'))}</div>` : ''}
    <div class="group-label">${esc(t('Help & settings'))}</div>
    <div class="list">${row('#/help', 'help', t('Help & support'))}${row('#/safety', 'shield', t('Safety tips'))}${langRow()}${row('#/settings', 'lock', t('Settings'), t('Account, notifications, privacy'))}${row('#/about', 'info', t('About Servify'))}</div>
    <div class="list" style="margin-top:14px">${btnRow('signout', 'logout', t('Sign out'), 'danger')}</div>
    <p style="text-align:center;color:var(--faint);font-size:12px;margin-top:18px">Servify ${esc(window.SERVIFY_CONFIG.version)}</p>
  </div>${tabs('me')}`);
  bindLang();
  $('#signout').onclick = async () => { if (await confirmSheet(t('Sign out?'), t('You can sign back in any time.'), t('Sign out'))) { await db.auth.signOut(); S.user = null; S.profile = null; S.recent = []; localStorage.removeItem('servify_recent'); S.cache.clear(); toast(t('Signed out')); go('/', true); } };
  if (isProv) {
    const pb = $('#provbox');
    const [ls, ct] = await Promise.all([
      db.from('listings').select('id,status').eq('user_id', S.user.id),
      db.from('contacts').select('id,status', { count: 'exact' }).eq('provider_user_id', S.user.id).eq('status', 'new'),
    ]);
    const live = (ls.data || []).filter((l) => l.status === 'active').length, pend = (ls.data || []).filter((l) => l.status === 'pending').length;
    if (pb) pb.innerHTML = `<div class="stat-row"><a class="stat" href="#/my-listings"><div class="v">${live}</div><div class="l">${esc(t('Live listings'))}</div></a><a class="stat" href="#/my-listings"><div class="v">${pend}</div><div class="l">${esc(t('In review'))}</div></a><a class="stat" href="#/leads"><div class="v" style="color:${ct.count ? 'var(--accent)' : 'inherit'}">${ct.count || 0}</div><div class="l">${esc(t('New leads'))}</div></a></div>
      <a class="plan" href="#/plan" style="text-decoration:none"><div><div class="l">${esc(t('Your plan'))}</div><div class="v">${esc(planLabel(p))}</div></div>${icon('chev')}</a>`;
  }
}
export function planLabel(p) {
  if (p.role === 'provider' && S.kyc && S.kyc !== 'approved') return S.kyc === 'pending' ? t('Not active yet · MyKad being checked') : t('Not active yet · verify your MyKad');
  if (p.role === 'provider') return t('Free during beta');
  return t('Free account');
}
function langRow() { return `<button class="row" id="langrow"><span class="ic">${icon('globe')}</span><span class="tx"><span class="t">${esc(t('Language'))}</span><span class="d" style="display:block">${S.lang === 'ms' ? 'Bahasa Melayu' : 'English'}</span></span>${icon('chev', 'sm chev')}</button>`; }
function bindLang() {
  const r = $('#langrow'); if (!r) return;
  r.onclick = async () => { const v = await optionsSheet(t('Language'), [{ v: 'en', label: 'English', on: S.lang === 'en' }, { v: 'ms', label: 'Bahasa Melayu', on: S.lang === 'ms' }]); if (v) { setLang(v); toast(v === 'ms' ? 'Bahasa ditukar ke Bahasa Melayu' : 'Language set to English'); me(); } };
}

export async function editProfile() {
  const p = S.profile || {};
  mount(`<div class="screen no-tabs">${header(t('Edit profile'))}<form class="pad" id="f" style="padding-top:8px" novalidate>
    <div class="field"><label for="nm">${esc(t('Full name'))}</label><input class="input" id="nm" maxlength="80" autocomplete="name" value="${esc(p.full_name || '')}"></div>
    <div class="field"><label for="ph">${esc(t('Phone number'))}</label><input class="input" id="ph" type="tel" inputmode="tel" maxlength="16" placeholder="012-345 6789" value="${esc(p.phone || '')}"><div class="hint">${esc(t('Only shared with providers you contact.'))}</div></div>
    <div class="field"><label for="lc">${esc(t('Area'))}</label><select class="input" id="lc"><option value="">${esc(t('Choose your area'))}</option>${LOCS.map((l) => `<option ${p.location === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    <div class="field"><label>${esc(t('Email'))}</label><input class="input" value="${esc(S.user.email)}" disabled><div class="hint">${esc(t('To change your email, contact support.'))}</div></div>
    <div class="err" id="ferr"></div><button class="btn primary block" id="save">${esc(t('Save changes'))}</button></form></div>`);
  $('#f').addEventListener('submit', (e) => {
    e.preventDefault(); const err = $('#ferr'); err.textContent = '';
    const nm = $('#nm').value.trim().replace(/\s+/g, ' '), ph = $('#ph').value.trim(), lc = $('#lc').value;
    if (nm.length < 2) { err.textContent = t('Enter your name.'); return; }
    if (ph && !validPhoneMY(ph)) { err.textContent = t('Enter a valid Malaysian phone number, e.g. 012-345 6789.'); return; }
    busy($('#save'), async () => {
      const { error } = await db.from('profiles').update({ full_name: nm, phone: ph || null, location: lc || null }).eq('id', S.user.id);
      if (error) { err.textContent = friendlyError(error); return; }
      await window.__loadMe(); toast(t('Saved')); go('/me', true);
    });
  });
}

export async function settings() {
  const np = (S.profile && S.profile.notif_prefs) || {};
  const p = S.profile || {}, isProv = p.role === 'provider';
  const ids = ((S.user && S.user.identities) || []).map((i) => i.provider);
  const hasPwId = !ids.length || ids.includes('email');
  const method = [hasPwId ? t('Email & password') : '', ids.includes('google') ? 'Google' : ''].filter(Boolean).join(' + ');
  const sw = (id, on) => `<input type="checkbox" class="sw" id="${id}" ${on ? 'checked' : ''}>`;
  const info = (ic, title, desc) => `<div class="row" style="cursor:default"><span class="ic">${icon(ic)}</span><span class="tx"><span class="t">${esc(title)}</span><span class="d" style="display:block">${esc(desc)}</span></span></div>`;
  const tog = (id, title, desc, on) => `<label class="row"><span class="tx"><span class="t">${esc(title)}</span><span class="d" style="display:block;white-space:normal;overflow:visible;text-overflow:clip">${esc(desc)}</span></span>${sw(id, on)}</label>`;
  mount(`<div class="screen no-tabs">${header(t('Settings'))}
    <style>.sw{appearance:none;-webkit-appearance:none;width:46px;height:28px;border-radius:99px;background:#d9d2c8;position:relative;flex:none;cursor:pointer;transition:background .2s}.sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .2s}.sw:checked{background:var(--accent)}.sw:checked::after{transform:translateX(18px)}</style>
    <div class="group-label">${esc(t('Account'))}</div>
    <div class="list">${row('#/me/edit', 'user', t('Edit profile'), t('Name, phone number and area'))}${info('inbox', t('Email'), S.user.email)}${info('shield', t('Sign-in method'), method)}${hasPwId ? btnRow('pw', 'lock', t('Change password')) : ''}</div>
    <div class="group-label">${esc(t('Notifications'))}</div>
    <div class="list">${tog('en', t('Email updates'), t('Enquiries, listing updates and replies'), np.email_notif !== false)}${tog('mk', t('News & offers'), t('Occasional emails about new features and offers. Off unless you turn it on.'), np.marketing === true)}</div>
    <div class="group-label">${esc(t('App preferences'))}</div>
    <div class="list">${langRow()}<button class="row" id="arearow"><span class="ic">${icon('pin')}</span><span class="tx"><span class="t">${esc(t('Default area'))}</span><span class="d" style="display:block" id="areav">${esc(S.loc || t('All Malaysia'))}</span></span>${icon('chev', 'sm chev')}</button>${btnRow('clr', 'clock', t('Clear recently viewed'))}</div>
    <div class="group-label">${esc(t('Privacy & safety'))}</div>
    <div class="list">${row('#/blocked', 'block', t('Blocked people'))}${row('#/safety', 'shield', t('Safety tips'))}${btnRow('dl', 'doc', t('Download my data'))}</div>
    <div class="group-label">${esc(t('Help'))}</div>
    <div class="list">${row('#/help', 'help', t('Help centre'))}${row('#/help/new', 'flag', t('Report a problem'))}${btnRow('shr', 'share', t('Share Servify with a friend'))}${row('#/about', 'info', t('About Servify'))}</div>
    <div class="group-label">${esc(t('Legal'))}</div>
    <div class="list">${row(SITE + '/terms.html', 'doc', t('Terms of Service'))}${row(SITE + '/privacy-policy.html', 'doc', t('Privacy Policy'))}${isProv ? row(SITE + '/provider-agreement.html', 'doc', t('Provider Agreement')) : ''}</div>
    <div class="group-label">${esc(t('Account actions'))}</div>
    <div class="list">${btnRow('so', 'logout', t('Sign out'))}${btnRow('outall', 'logout', t('Sign out of all devices'))}${btnRow('del', 'trash', t('Delete my account'), 'danger')}${row(SITE + '/delete-account.html', 'doc', t('How account deletion works'), t('What we delete and what we keep'))}</div>
    <p style="text-align:center;color:var(--faint);font-size:12px;margin:18px 0 8px">Servify ${esc(window.SERVIFY_CONFIG.version)}</p>
  </div>`);
  bindLang();
  const savePref = async (key, el) => {
    const cur = (S.profile && S.profile.notif_prefs) || {};
    const prefs = { ...cur, [key]: el.checked };
    const { error } = await db.from('profiles').update({ notif_prefs: prefs }).eq('id', S.user.id);
    if (error) { toast(friendlyError(error), true); el.checked = !el.checked; return; } S.profile.notif_prefs = prefs; toast(t('Saved'));
  };
  $('#en').onchange = (e) => savePref('email_notif', e.target);
  $('#mk').onchange = (e) => savePref('marketing', e.target);
  $('#arearow').onclick = async () => {
    const v = await optionsSheet(t('Default area'), [{ v: '__all', label: t('All Malaysia'), on: !S.loc }, ...LOCS.map((l) => ({ v: l, label: l, on: S.loc === l }))]);
    if (!v) return; S.loc = v === '__all' ? '' : v; localStorage.setItem('servify_loc', S.loc); S.cache.clear(); $('#areav').textContent = S.loc || t('All Malaysia'); toast(t('Saved'));
  };
  $('#clr').onclick = async () => { if (await confirmSheet(t('Clear recently viewed?'), t('This only clears the list on this phone.'), t('Clear'))) { S.recent = []; localStorage.removeItem('servify_recent'); toast(t('Cleared')); } };
  $('#shr').onclick = async () => {
    const data = { title: 'Servify', text: t('Find MyKad-verified local service providers on Servify.'), url: SITE };
    try { if (navigator.share) { await navigator.share(data); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(SITE); toast(t('Link copied')); } catch (e) { toast(SITE); }
  };
  $('#so').onclick = async () => { if (await confirmSheet(t('Sign out?'), t('You can sign back in any time.'), t('Sign out'))) { await db.auth.signOut(); S.user = null; S.profile = null; S.recent = []; localStorage.removeItem('servify_recent'); S.cache.clear(); toast(t('Signed out')); go('/', true); } };
  if (hasPwId) $('#pw').onclick = () => sheet(`<h2>${esc(t('Change password'))}</h2><p class="sub">${esc(t('At least 8 characters with a capital letter, a small letter and a number.'))}</p>
    <div class="field"><label for="np0">${esc(t('Current password'))}</label><input class="input" id="np0" type="password" autocomplete="current-password" maxlength="72"></div>
    <div class="field"><label for="np1">${esc(t('New password'))}</label><input class="input" id="np1" type="password" autocomplete="new-password" maxlength="72"></div>
    <div class="field"><label for="np2">${esc(t('Confirm new password'))}</label><input class="input" id="np2" type="password" autocomplete="new-password" maxlength="72"></div>
    <div class="err" id="perr"></div><div class="btns"><button class="btn" data-close>${esc(t('Cancel'))}</button><button class="btn primary" id="psave">${esc(t('Save'))}</button></div>`, {
    onOpen: (el, close) => { el.querySelector('#psave').onclick = (e) => busy(e.currentTarget, async () => {
      const c0 = el.querySelector('#np0').value, a = el.querySelector('#np1').value, b = el.querySelector('#np2').value, er = el.querySelector('#perr');
      er.textContent = '';
      if (!c0) { er.textContent = t('Enter your current password.'); return; }
      if (a.length < 8 || !/\d/.test(a) || !/[a-z]/.test(a) || !/[A-Z]/.test(a)) { er.textContent = t('Use at least 8 characters with a capital letter, a small letter and a number.'); return; }
      if (a !== b) { er.textContent = t('Passwords don’t match.'); return; }
      if (a === c0) { er.textContent = t('Choose a new password that is different from your current one.'); return; }
      const chk = await db.auth.signInWithPassword({ email: S.user.email, password: c0 });
      if (chk.error) { er.textContent = t('Your current password is wrong.'); return; }
      const { error } = await db.auth.updateUser({ password: a }); if (error) { er.textContent = friendlyError(error); return; }
      close(); toast(t('Password updated'));
    }); },
  });
  $('#outall').onclick = async () => { if (await confirmSheet(t('Sign out everywhere?'), t('You’ll be signed out on every phone and computer, including this one.'), t('Sign out everywhere'))) { await db.auth.signOut({ scope: 'global' }); go('/', true); } };
  $('#dl').onclick = (e) => busy(e.currentTarget, async () => {
    const uid = S.user.id;
    const [pr, pv, ls, ct, rv, tk, convResult] = await Promise.all([
      db.from('profiles').select('*').eq('id', uid).maybeSingle(), db.from('providers').select('*').eq('id', uid).maybeSingle(),
      db.from('listings').select('*').eq('user_id', uid), db.from('contacts').select('*').eq('user_id', uid),
      db.from('reviews').select('*').eq('reviewer_id', uid), db.from('support_tickets').select('*').eq('user_id', uid),
      db.rpc('my_conversations'),
    ]);
    const baseResults = [pr, pv, ls, ct, rv, tk];
    if (baseResults.some((x) => x.error) || convResult.error) throw new Error(t('Could not export your data. Please try again or contact support.'));
    const listingIds = (ls.data || []).map((x) => x.id).filter(Boolean);
    const receivedReviewsResult = listingIds.length
      ? await db.from('reviews').select('*').in('listing_id', listingIds).limit(5000)
      : { data: [], error: null };
    if (receivedReviewsResult.error) throw new Error(t('Could not export your data. Please try again or contact support.'));
    const reviews = [...(rv.data || []), ...(receivedReviewsResult.data || [])]
      .filter((review, index, all) => all.findIndex((x) => x.id === review.id) === index);
    const conversations = convResult.data || [];
    const conversationIds = conversations.map((x) => x.id).filter(Boolean);
    let messages = [];
    if (conversationIds.length) {
      const { data, error } = await db.from('messages').select('*').in('conversation_id', conversationIds).limit(5000);
      if (error) throw new Error(t('Could not export your data. Please try again or contact support.'));
      messages = data || [];
    }
    const out = { exported_at: new Date().toISOString(), account: { id: uid, email: S.user.email, created_at: S.user.created_at }, profile: pr.data, provider: pv.data, listings: ls.data, enquiries_sent: ct.data, reviews, support_requests: tk.data, conversations, messages };
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'servify-my-data.json'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(t('Your data file is downloading'));
  });
  const hasPw = ((S.user && S.user.identities) || [{ provider: 'email' }]).some((i) => i.provider === 'email');
  $('#del').onclick = () => sheet(`<h2 style="color:var(--red)">${esc(t('Delete your account?'))}</h2><p class="sub">${esc(t('This permanently deletes your profile, listings, photos and saved services. It can’t be undone.'))}</p>
    ${hasPw ? `<div class="field"><label for="dpw">${esc(t('Your password'))}</label><input class="input" id="dpw" type="password" autocomplete="current-password" maxlength="72"></div>` : ''}
    <div class="field"><label for="dc">${t('Type <strong>DELETE</strong> to confirm')}</label><input class="input" id="dc" autocomplete="off" autocapitalize="characters"></div>
    <div class="err" id="derr"></div>
    <div class="btns"><button class="btn" data-close>${esc(t('Cancel'))}</button><button class="btn" id="dgo" disabled style="background:var(--red);border-color:var(--red);color:#fff">${esc(t('Delete forever'))}</button></div>`, {
    onOpen: (el, close) => {
      const inp = el.querySelector('#dc'), go2 = el.querySelector('#dgo');
      const pwi = el.querySelector('#dpw'), derr = el.querySelector('#derr');
      const sync = () => { go2.disabled = inp.value.trim() !== 'DELETE' || (pwi && !pwi.value); };
      inp.oninput = sync; if (pwi) pwi.oninput = sync;
      go2.onclick = () => busy(go2, async () => {
        derr.textContent = '';
        const { data, error } = await db.functions.invoke('delete-account', { body: { confirm: 'DELETE', password: pwi ? pwi.value : '' } });
        if (error) {
          const info = error.context && typeof error.context.json === 'function' ? await error.context.json().catch(() => ({})) : {};
          derr.textContent = info.code === 'wrong_password' ? t('Wrong password. Your account was not deleted.') : info.code === 'password_required' ? t('Enter your password to confirm.') : friendlyError(info.error || error);
          return;
        }
        if (data && data.error) { derr.textContent = friendlyError(data.error); return; }
        close(); await db.auth.signOut().catch(() => {}); localStorage.removeItem('servify_recent'); toast(t('Your account has been deleted.')); go('/', true);
      });
    },
  });
}

export async function blocked() {
  mount(`<div class="screen no-tabs">${header(t('Blocked people'))}<div id="bl"></div></div>`);
  const { data } = await db.from('user_blocks').select('blocked_id,created_at').order('created_at', { ascending: false });
  const list = data || [];
  $('#bl').innerHTML = list.length ? `<p class="pad" style="color:var(--muted);font-size:13.5px">${esc(t('You don’t see listings from people you’ve blocked.'))}</p><div class="list">${list.map((b, i) => `<div class="row"><span class="tx"><span class="t">${esc(t('Blocked user {n}', { n: i + 1 }))}</span><span class="d" style="display:block">${esc(t('Blocked {when}', { when: ago(b.created_at) }))}</span></span><button class="btn sm" data-ub="${esc(b.blocked_id)}">${esc(t('Unblock'))}</button></div>`).join('')}</div>`
    : `<div class="empty"><div class="em">🙂</div><h3>${esc(t('No one blocked'))}</h3><p>${esc(t('You can block a provider from the ⋯ menu on their listing.'))}</p></div>`;
  $('#bl').addEventListener('click', async (e) => { const b = e.target.closest('[data-ub]'); if (!b) return; await db.from('user_blocks').delete().eq('blocker_id', S.user.id).eq('blocked_id', b.dataset.ub); if (S.blocked) S.blocked.delete(b.dataset.ub); S.cache && S.cache.clear && S.cache.clear(); toast(t('Unblocked')); blocked(); });
}

export async function myEnquiries() {
  mount(`<div class="screen no-tabs">${header(t('My enquiries'))}<div id="eq"></div></div>`);
  const { data } = await db.from('contacts').select('id,subject,message,status,created_at,listing_id,responded_at').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(100);
  const list = data || [];
  $('#eq').innerHTML = list.length ? `<div class="stack">${list.map((c) => `<a class="lrow" href="${c.listing_id ? '#/listing/' + esc(c.listing_id) : '#/help'}"><span class="ph">📩</span><span style="flex:1;min-width:0"><span class="t" style="display:block">${esc(c.subject || t('Enquiry'))}</span><span class="m" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.message || '')}</span><span class="m">${esc(ago(c.created_at))} · ${c.responded_at ? `<span style="color:var(--green)">${esc(t('Provider replied'))}</span>` : esc(t('Waiting for reply'))}</span></span></a>`).join('')}</div>`
    : `<div class="empty"><div class="em">📩</div><h3>${esc(t('No enquiries yet'))}</h3><p>${esc(t('When you contact a provider, it’s tracked here.'))}</p><a class="btn primary" href="#/explore">${esc(t('Find a service'))}</a></div>`;
}

/* ───────── Help & support ───────── */
const TOPICS = [['account', 'My account'], ['listing', 'A listing'], ['payment', 'Free beta or future pricing'], ['problem_with_provider', 'Problem with a provider'], ['safety', 'Safety concern'], ['privacy', 'Privacy & my data'], ['other', 'Something else']];
export async function help() {
  mount(`<div class="screen no-tabs">${header(t('Help & support'))}
    <div class="pad"><div class="card" style="padding:16px;display:flex;gap:12px;align-items:center"><span style="font-size:34px">🛟</span><div style="flex:1"><strong>${esc(t('We’re here to help'))}</strong><div style="color:var(--muted);font-size:13.5px">${esc(t('We usually reply within 24 hours. Urgent safety issues first.'))}</div></div></div>
    <a class="btn primary block" href="#/help/new" style="margin-top:12px">${esc(t('Contact support'))}</a></div>
    <div class="group-label">${esc(t('Common questions'))}</div>
    <div class="list">${faq('How do I know a provider is real?', 'Look for the green Verified badge. It means our team checked their MyKad (and SSM for businesses). Read reviews and message them on WhatsApp before you pay.')}
      ${faq('Is Servify free for customers?', 'Yes. Searching and contacting providers is completely free.')}
      ${faq('How do I list my service?', 'Tap “Offer” at the bottom, create your listing and verify your IC. It’s free during our beta.')}
      ${faq('Someone asked me to pay a deposit. Is it safe?', 'Only pay after you’ve checked the provider and agreed the job in writing. Never pay to a personal account for “booking fees”. Report anything suspicious.')}
      ${faq('How do I delete my account?', 'Go to Me → Settings → Delete my account.')}</div>
    <div class="group-label">${esc(t('Your requests'))}</div><div id="tk" class="stack"></div>
  </div>`);
  document.querySelectorAll('[data-faq]').forEach((b) => (b.onclick = () => { const d = b.nextElementSibling; d.hidden = !d.hidden; }));
  const { data } = await db.from('support_tickets').select('id,subject,status,admin_reply,created_at,updated_at').order('created_at', { ascending: false }).limit(50);
  const list = data || [];
  $('#tk').innerHTML = list.length ? list.map((k) => `<div class="card" style="padding:14px"><div style="display:flex;justify-content:space-between;gap:8px"><strong style="font-size:14.5px">${esc(k.subject)}</strong><span class="status-pill ${k.status === 'solved' ? 'st-active' : k.status === 'waiting' ? 'st-pending' : 'st-paused'}">${esc(t(k.status === 'solved' ? 'Solved' : k.status === 'waiting' ? 'Waiting for you' : 'Open'))}</span></div><div style="font-size:12px;color:var(--muted)">${esc(ago(k.created_at))}</div>${k.admin_reply ? `<div class="review" style="padding-bottom:0"><div class="rp"><strong>${esc(t('Servify Support'))}:</strong> ${esc(k.admin_reply)}</div></div>` : ''}</div>`).join('')
    : `<p class="pad" style="color:var(--muted);font-size:13.5px;margin:0">${esc(t('You haven’t contacted support yet.'))}</p>`;
}
function faq(q, a) { return `<div><button class="row" data-faq><span class="tx"><span class="t">${esc(t(q))}</span></span>${icon('down', 'sm chev')}</button><div hidden style="padding:0 16px 14px;color:var(--ink-2);font-size:14px">${esc(t(a))}</div></div>`; }

export function newTicket() {
  mount(`<div class="screen no-tabs">${header(t('Contact support'))}<form class="pad" id="f" novalidate style="padding-top:6px">
    <div class="field"><label for="tp">${esc(t('What’s it about?'))}</label><select class="input" id="tp">${TOPICS.map((x) => `<option value="${x[0]}">${esc(t(x[1]))}</option>`).join('')}</select></div>
    <div class="field"><label for="sj">${esc(t('Subject'))}</label><input class="input" id="sj" maxlength="150" placeholder="${esc(t('e.g. I can’t edit my listing'))}"></div>
    <div class="field"><label for="ms">${esc(t('Message'))}</label><textarea class="input" id="ms" maxlength="4000" placeholder="${esc(t('Tell us what happened. Include dates, names and the listing if relevant.'))}"></textarea></div>
    <div class="err" id="ferr"></div><button class="btn primary block" id="send">${esc(t('Send'))}</button>
    <p class="fine">${esc(t('In danger? Call 999 first.'))}</p></form></div>`);
  $('#f').addEventListener('submit', (e) => {
    e.preventDefault(); const err = $('#ferr'); err.textContent = '';
    const sj = $('#sj').value.trim(), ms = $('#ms').value.trim();
    if (sj.length < 3) { err.textContent = t('Add a short subject.'); return; }
    if (ms.length < 10) { err.textContent = t('Please describe the problem (at least 10 characters).'); return; }
    busy($('#send'), async () => {
      const { error } = await db.from('support_tickets').insert({ topic: $('#tp').value, subject: sj, message: ms });
      if (error) { err.textContent = friendlyError(error); return; }
      toast(t('Sent. We’ll reply here and by email.')); go('/help', true);
    });
  });
}

export function safety() {
  mount(`<div class="screen no-tabs">${header(t('Safety tips'))}<div class="prose">
    <div class="banner ok" style="margin:0 0 6px">${icon('shield')}<span>${esc(t('Servify checks every provider’s MyKad before their listing goes live.'))}</span></div>
    <h3>${esc(t('Before you hire'))}</h3><ul><li>${esc(t('Choose providers with the Verified badge and good reviews.'))}</li><li>${esc(t('Agree the price and job in writing on WhatsApp, so there’s a record.'))}</li><li>${esc(t('Ask for photos of past work and a clear quote.'))}</li></ul>
    <h3>${esc(t('Paying'))}</h3><ul><li>${esc(t('Never pay the full amount upfront to someone you haven’t met.'))}</li><li>${esc(t('Be careful with “booking fees” to personal accounts.'))}</li><li>${esc(t('Servify staff will never ask you to pay or verify through WhatsApp.'))}</li></ul>
    <h3>${esc(t('If something goes wrong'))}</h3><ul><li>${esc(t('Report the listing from the ⋯ menu.'))}</li><li>${esc(t('Block anyone who makes you uncomfortable.'))}</li><li>${t('Check a bank account or phone number on <a class="link" href="https://semakmule.rmp.gov.my" target="_blank" rel="noopener">Semak Mule (PDRM)</a> before paying.')}</li><li>${esc(t('In an emergency, call 999.'))}</li></ul>
    <a class="btn primary block" href="#/help/new" style="margin-top:16px">${esc(t('Report a problem'))}</a></div></div>`);
}

export function about() {
  mount(`<div class="screen no-tabs">${header(t('About Servify'))}<div class="prose" style="text-align:center;padding-top:20px">
    <span class="logo" style="justify-content:center;font-size:26px"><i>S</i>Servify</span>
    <p>${esc(t('Servify connects Malaysians with identity-checked local service providers — cleaners, tutors, aircond technicians, caterers and more.'))}</p>
    <p style="color:var(--muted);font-size:13px">${esc(t('Version {v}', { v: window.SERVIFY_CONFIG.version }))}</p>
    <div class="list" style="margin:18px 0 0;text-align:left">${row(SITE, 'globe', 'servifymy.com')}${row(SITE + '/terms.html', 'doc', t('Terms of Service'))}${row(SITE + '/privacy-policy.html', 'doc', t('Privacy Policy'))}${row('mailto:support@servifymy.com', 'help', 'support@servifymy.com')}</div></div></div>`);
}
