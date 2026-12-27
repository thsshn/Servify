// Onboarding, sign in / sign up / forgot password, reset password
import { db, S, t, esc, icon, mount, go, toast, busy, friendlyError, setLang, isNative, SITE, $, CATS, LOCS, catName, validPhoneMY } from './core.js';

const SLIDES = [
  ['🧰', 'Trusted local services, in one app', 'Cleaners, aircond, tutors, caterers and more — near you, across Malaysia.'],
  ['🛡️', 'Every provider checks in with their MyKad', 'Look for the green Verified badge. Read real reviews from real customers.'],
  ['💬', 'Compare, then contact', 'Check reviews and the Verified badge, then WhatsApp or call in one tap.'],
];
export function welcome() {
  let i = 0;
  const draw = () => {
    const s = SLIDES[i];
    mount(`<div class="onb">
      <div class="top"><span class="logo"><i>S</i>Servify</span>
        <div class="seg" style="width:150px" role="group" aria-label="Language"><button class="${S.lang === 'en' ? 'on' : ''}" data-l="en">EN</button><button class="${S.lang === 'ms' ? 'on' : ''}" data-l="ms">BM</button></div></div>
      <div class="art" aria-hidden="true">${s[0]}</div>
      <div class="dots">${SLIDES.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <h1>${esc(t(s[1]))}</h1><p>${esc(t(s[2]))}</p>
      ${i < SLIDES.length - 1 ? `<button class="btn primary block" id="next">${esc(t('Next'))}</button><button class="btn ghost block" id="skip" style="margin-top:6px">${esc(t('Skip'))}</button>`
        : `<button class="btn primary block" id="signup">${esc(t('Create an account'))}</button><button class="btn block" id="signin" style="margin-top:10px">${esc(t('I already have an account'))}</button><button class="btn ghost block" id="browse" style="margin-top:6px">${esc(t('Just browse for now'))}</button>`}
    </div>`);
    document.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => { setLang(b.dataset.l); draw(); }));
    const done = (to) => { localStorage.setItem('servify_onboarded', '1'); go(to, true); };
    if ($('#next')) { $('#next').onclick = () => { i++; draw(); }; $('#skip').onclick = () => { i = SLIDES.length - 1; draw(); }; }
    else { $('#signup').onclick = () => { localStorage.setItem('servify_onboarded', '1'); go('/auth?m=up', true); }; $('#signin').onclick = () => { localStorage.setItem('servify_onboarded', '1'); go('/auth', true); }; $('#browse').onclick = () => done('/'); }
  };
  draw();
}

function redirectUrl() { return isNative ? SITE + '/auth-callback.html' : location.origin + location.pathname; }
// Email links (confirm sign-up, reset password) must work when opened on ANY device or browser — e.g. tapped in Gmail
// while the account was created in the app. So they use the website's link flow (auth-callback.html), not the app's
// one-device PKCE flow. This client only sends emails; it never stores a session.
const emailDb = window.supabase.createClient(window.SERVIFY_CONFIG.url, window.SERVIFY_CONFIG.anonKey, { auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'servify-email-links' } });
const CONFIRM_URL = SITE + '/auth-callback.html?next=app';
const RESET_URL = SITE + '/auth-callback.html';
function afterAuth() {
  const to = sessionStorage.getItem('servify_after_auth'); sessionStorage.removeItem('servify_after_auth');
  go(to && to.startsWith('/') && !to.startsWith('/auth') ? to : '/', true);
}
export function pwOk(p) { return p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p); }
function pwStrength(p) { let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++; return s; }

export function authScreen() {
  if (S.user) return afterAuth();
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  let mode = params.get('m') === 'up' ? 'up' : params.get('m') === 'forgot' ? 'forgot' : 'in';
  let role = params.get('r') === 'provider' ? 'provider' : params.get('r') === 'seeker' ? 'seeker' : null;
  let ptype = 'individual';
  const vals = {};
  const keep = () => document.querySelectorAll('#f input:not([type=checkbox]):not([type=password]), #f select').forEach((el) => { if (el.id) vals[el.id] = el.value; });
  const v = (id) => esc(vals[id] || '');
  // "Back to sign in" on the email-sent screen: we're already on #/auth, so a link wouldn't re-render — switch mode directly.
  function bindToSignIn(email) {
    ['#tosignin', '#sentback'].forEach((sel) => { const b = $(sel); if (b) b.onclick = (e) => { e.preventDefault(); mode = 'in'; if (email) vals.em = email; if (location.hash !== '#/auth') history.replaceState(null, '', '#/auth'); draw(); }; });
  }
  const draw = () => {
    mount(`<div class="auth">
      <div style="display:flex;justify-content:space-between;align-items:center"><button class="icon-btn" id="close" aria-label="${esc(t('Close'))}">${icon('x')}</button>
        <div class="seg" style="width:120px"><button class="${S.lang === 'en' ? 'on' : ''}" data-l="en">EN</button><button class="${S.lang === 'ms' ? 'on' : ''}" data-l="ms">BM</button></div></div>
      ${mode === 'forgot' ? `<h1>${esc(t('Reset your password'))}</h1><p class="sub">${esc(t('Enter your email and we’ll send you a link to set a new password.'))}</p>
        <form id="f" novalidate><div class="field"><label for="em">${esc(t('Email'))}</label><input class="input" id="em" type="email" autocomplete="email" inputmode="email" required maxlength="200"></div>
        <div class="err" id="ferr" role="alert"></div><button class="btn primary block" id="go" type="submit">${esc(t('Send reset link'))}</button></form>
        <p class="fine"><button class="link" id="toin">${esc(t('Back to sign in'))}</button></p>`
      : mode === 'up' && !role ? `<h1>${esc(t('Join Servify'))}</h1><p class="sub">${esc(t('How will you use Servify? You can change this later.'))}</p>
        <div class="choice" id="role">
          <button type="button" data-r="seeker" style="padding:18px"><span class="em" style="width:52px;height:52px;font-size:26px">🔎</span><span><span class="t" style="font-size:16px">${esc(t('I need a service'))}</span><br><span class="d">${esc(t('Find and hire cleaners, tutors, aircond and more. Always free.'))}</span></span>${icon('chev')}</button>
          <button type="button" data-r="provider" style="padding:18px"><span class="em" style="width:52px;height:52px;font-size:26px">💼</span><span><span class="t" style="font-size:16px">${esc(t('I offer a service'))}</span><br><span class="d">${esc(t('Get customers for your business. Free during our beta.'))}</span></span>${icon('chev')}</button>
        </div>
        <p class="fine" style="margin-top:22px">${esc(t('Already have an account?'))} <button class="link" id="tin">${esc(t('Sign in'))}</button></p>`
      : `<h1>${esc(mode === 'up' ? (role === 'provider' ? t('Create your provider account') : t('Create your account')) : t('Welcome back'))}</h1><p class="sub">${esc(mode === 'up' ? (role === 'provider' ? t('Tell customers who you are. Next you’ll verify your MyKad — we activate your account once it’s approved.') : t('It’s free. Takes less than a minute.')) : t('Sign in to contact providers and save services.'))}</p>
        ${mode === 'up' ? `<button type="button" class="chip" id="chrole" style="margin:-8px 0 18px">${role === 'provider' ? '💼 ' + esc(t('Signing up as a provider')) : '🔎 ' + esc(t('Signing up as a customer'))} · <span class="link">${esc(t('Change'))}</span></button>`
          : `<div class="seg" style="margin-bottom:18px"><button class="on" id="tin">${esc(t('Sign in'))}</button><button id="tup">${esc(t('Sign up'))}</button></div>`}
        <form id="f" novalidate>
        ${mode === 'up' ? `<div class="field"><label for="nm">${esc(t('Full name'))}</label><input class="input" id="nm" autocomplete="name" required maxlength="80" value="${v('nm')}" ${role === 'provider' ? `placeholder="${esc(t('As on your MyKad'))}"` : ''}></div>` : ''}
        ${mode === 'up' && role === 'provider' ? `
          <div class="group-label" style="padding:6px 0 10px">${esc(t('Your business'))}</div>
          <div class="field"><label>${esc(t('I’m registering as'))}</label><div class="seg" id="ptype"><button type="button" class="${ptype === 'individual' ? 'on' : ''}" data-pt="individual">${esc(t('Individual / freelancer'))}</button><button type="button" class="${ptype === 'business' ? 'on' : ''}" data-pt="business">${esc(t('Registered business'))}</button></div>
            <div class="hint">${esc(ptype === 'business' ? t('You’ll upload your SSM certificate during verification.') : t('No company needed — many of our providers are freelancers.'))}</div></div>
          <div class="field"><label for="bn">${esc(ptype === 'business' ? t('Business name (as registered with SSM)') : t('Business or display name'))}</label><input class="input" id="bn" maxlength="80" value="${v('bn')}" placeholder="${esc(t('e.g. Kak Ros Cleaning'))}"><div class="hint">${esc(t('This is what customers see on your listings.'))}</div></div>
          <div class="field"><label for="ph">${esc(t('WhatsApp number'))}</label><input class="input" id="ph" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" value="${v('ph')}" placeholder="012-345 6789"><div class="hint">${esc(t('Customers contact you here. Only shown to signed-in users.'))}</div></div>
          <div class="field"><label for="ca">${esc(t('Main service'))}</label><select class="input" id="ca"><option value="">${esc(t('Choose a category'))}</option>${CATS.map((c) => `<option value="${c[0]}" ${vals.ca === c[0] ? 'selected' : ''}>${c[2]} ${esc(catName(c[0]))}</option>`).join('')}</select></div>
          <div class="field"><label for="lo">${esc(t('Where are you based?'))}</label><select class="input" id="lo"><option value="">${esc(t('Choose your area'))}</option>${LOCS.map((x) => `<option ${vals.lo === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
          <div class="group-label" style="padding:6px 0 10px">${esc(t('Your login'))}</div>` : ''}
        <div class="field"><label for="em">${esc(t('Email'))}</label><input class="input" id="em" type="email" autocomplete="email" inputmode="email" required maxlength="200" value="${esc(vals.em || sessionStorage.getItem('servify_last_email') || '')}"></div>
        <div class="field"><label for="pw">${esc(t('Password'))}</label><div class="pw"><input class="input" id="pw" type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" required minlength="8" maxlength="72"><button type="button" class="icon-btn" id="eye" aria-label="${esc(t('Show password'))}">${icon('eye')}</button></div>
          ${mode === 'up' ? `<div class="hint" id="pwh">${esc(t('Use at least 8 characters with a capital letter, a small letter and a number.'))}</div>` : `<div style="text-align:right;margin-top:8px"><button type="button" class="link" id="toforgot">${esc(t('Forgot password?'))}</button></div>`}</div>
        ${mode === 'up' ? `<div class="field"><label>${esc(t('App language'))}</label><div class="seg" id="langpick"><button type="button" class="${S.lang === 'en' ? 'on' : ''}" data-l2="en">English</button><button type="button" class="${S.lang === 'ms' ? 'on' : ''}" data-l2="ms">Bahasa Melayu</button></div></div>
          <label class="check" style="margin-bottom:16px"><input type="checkbox" id="agree"> <span>${t('I agree to the <a href="{s}/terms.html" target="_blank" rel="noopener" class="link">Terms</a> and <a href="{s}/privacy-policy.html" target="_blank" rel="noopener" class="link">Privacy Policy</a>, and I’m 18 or older.', { s: SITE })}${role === 'provider' ? ` ${t('Providers also agree to the <a href="{s}/provider-agreement.html" target="_blank" rel="noopener" class="link">Service Provider Agreement</a>.', { s: SITE })}` : ''}</span></label>` : ''}
        <div class="err" id="ferr" role="alert"></div>
        <button class="btn primary block" id="go" type="submit">${esc(mode === 'up' ? (role === 'provider' ? t('Create provider account') : t('Create account')) : t('Sign in'))}</button></form>
        ${mode === 'in' ? `<div class="or">${esc(t('or'))}</div><button class="btn block" id="google"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>${esc(t('Sign in with Google'))}</button><p class="fine" style="margin-top:8px">${esc(t('Google sign-in works for accounts already registered with that Gmail address.'))}</p>` : ''}
        <p class="fine">${esc(t('Protected by Servify. We never share your email or phone number without your permission.'))}</p>`}
    </div>`);
    document.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => { keep(); setLang(b.dataset.l); draw(); }));
    document.querySelectorAll('[data-l2]').forEach((b) => (b.onclick = () => { keep(); setLang(b.dataset.l2); draw(); }));
    const cr = $('#chrole'); if (cr) cr.onclick = () => { keep(); role = null; draw(); };
    const pt = $('#ptype'); if (pt) pt.addEventListener('click', (e) => { const b = e.target.closest('[data-pt]'); if (!b) return; keep(); ptype = b.dataset.pt; draw(); });
    $('#close').onclick = () => go('/', true);
    const sw = (m) => { keep(); mode = m; draw(); };
    if ($('#tin')) $('#tin').onclick = () => sw('in');
    if ($('#tup')) $('#tup').onclick = () => { role = null; sw('up'); };
    if ($('#toforgot')) $('#toforgot').onclick = () => sw('forgot');
    if ($('#toin')) $('#toin').onclick = () => sw('in');
    const rp = $('#role'); if (rp) rp.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; role = b.dataset.r; draw(); window.scrollTo(0, 0); });
    const eye = $('#eye'); if (eye) eye.onclick = () => { const p = $('#pw'); p.type = p.type === 'password' ? 'text' : 'password'; eye.innerHTML = icon(p.type === 'password' ? 'eye' : 'eyeoff'); };
    const pwh = $('#pwh'); if (pwh) $('#pw').addEventListener('input', (e) => {
      const p = e.target.value; if (!p) { pwh.textContent = t('Use at least 8 characters with a capital letter, a small letter and a number.'); pwh.style.color = ''; return; }
      const need = [[p.length >= 8, t('8+ characters')], [/[A-Z]/.test(p), t('a capital letter')], [/[a-z]/.test(p), t('a small letter')], [/\d/.test(p), t('a number')]].filter((x) => !x[0]).map((x) => x[1]);
      pwh.textContent = need.length ? t('Still needs: {list}', { list: need.join(', ') }) : '✓ ' + t('Strong enough');
      pwh.style.color = need.length ? 'var(--amber)' : 'var(--green)';
    });
    const g = $('#google'); if (g) g.onclick = () => busy(g, async () => {
      if (isNative) {
        // Opens Google in the phone's browser; Servify reopens via the com.servifymy.app://login link (handled in main.js)
        const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: 'com.servifymy.app://login', skipBrowserRedirect: true } });
        if (error || !data || !data.url) { $('#ferr').textContent = friendlyError(error || 'Google sign-in is unavailable'); return; }
        location.href = data.url; return;
      }
      const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectUrl() } });
      if (error) $('#ferr').textContent = friendlyError(error);
    });
    const f = $('#f'); if (f) f.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  };
  async function submit() {
    const err = $('#ferr'); err.textContent = '';
    const em = $('#em').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { err.textContent = t('Enter a valid email address.'); $('#em').focus(); return; }
    const btn = $('#go');
    if (mode === 'forgot') {
      return busy(btn, async () => {
        const { error } = await emailDb.auth.resetPasswordForEmail(em, { redirectTo: RESET_URL });
        if (error) { err.textContent = friendlyError(error); return; }
        mount(sentScreen(t('Check your email'), t('If an account exists for {em}, we’ve sent a link to reset your password. It expires in 1 hour.', { em })));
        bindToSignIn(em);
      });
    }
    const pw = $('#pw').value;
    if (mode === 'up') {
      const nm = $('#nm').value.trim().replace(/\s+/g, ' ');
      if (nm.length < 2) { err.textContent = t('Enter your name.'); $('#nm').focus(); return; }
      if (!pwOk(pw)) { err.textContent = t('Use at least 8 characters with a capital letter, a small letter and a number.'); $('#pw').focus(); return; }
      const meta = {
        full_name: nm,
        role,
        language: S.lang,
        // Persist the user's explicit signup consent so email confirmation can
        // finish the chosen role without asking them to choose twice.
        terms_accepted: true,
        terms_accepted_at: new Date().toISOString(),
        terms_version: '2.4',
        privacy_version: '2.2',
        provider_agreement_accepted: role === 'provider',
        provider_agreement_version: role === 'provider' ? '1.2' : null
      };
      if (role === 'provider') {
        const bn = $('#bn').value.trim().replace(/\s+/g, ' '), ph = $('#ph').value.trim(), ca = $('#ca').value, lo = $('#lo').value;
        if (bn.length < 2) { err.textContent = t('Enter your business or display name.'); $('#bn').focus(); return; }
        if (!validPhoneMY(ph)) { err.textContent = t('Enter a valid Malaysian phone number, e.g. 012-345 6789.'); $('#ph').focus(); return; }
        if (!ca) { err.textContent = t('Choose your main service.'); $('#ca').focus(); return; }
        if (!lo) { err.textContent = t('Choose your area.'); $('#lo').focus(); return; }
        Object.assign(meta, { business_name: bn, phone: ph, category: ca, location: lo, provider_type: ptype });
      }
      if (!$('#agree').checked) { err.textContent = t('Please accept the Terms and Privacy Policy.'); return; }
      return busy(btn, async () => {
        const { data, error } = await emailDb.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: CONFIRM_URL, data: meta } });
        if (error) { err.textContent = friendlyError(error); return; }
        if (data.session) { await db.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token }); S.user = data.session.user; await window.__loadMe(); toast(t('Welcome to Servify!')); if (role === 'provider') { go('/verify', true); return; } afterAuth(); return; }
        mount(sentScreen(t('Confirm your email'), t('We sent a confirmation link to {em}. Tap it to finish creating your account, then come back and sign in.', { em }) + (role === 'provider' ? ' ' + t('After you sign in, we\u2019ll take you to verify your MyKad.') : ''), em));
        bindToSignIn(em);
        $('#resend') && ($('#resend').onclick = (e) => busy(e.currentTarget, async () => { const { error: re } = await emailDb.auth.resend({ type: 'signup', email: em, options: { emailRedirectTo: CONFIRM_URL } }); toast(re ? friendlyError(re) : t('Sent again. Check your spam folder too.'), !!re); }));
      });
    }
    if (!pw) { err.textContent = t('Enter your password.'); return; }
    return busy(btn, async () => {
      const { data: si, error } = await db.auth.signInWithPassword({ email: em, password: pw });
      if (error) {
        err.textContent = friendlyError(error);
        if (/not confirmed/i.test(error.message || '')) {
          err.insertAdjacentHTML('beforeend', ` <button type="button" class="link" id="rsc">${esc(t('Resend confirmation email'))}</button>`);
          $('#rsc').onclick = (ev) => busy(ev.currentTarget, async () => { const { error: re } = await emailDb.auth.resend({ type: 'signup', email: em, options: { emailRedirectTo: CONFIRM_URL } }); toast(re ? friendlyError(re) : t('Sent again. Check your spam folder too.'), !!re); });
        }
        return;
      }
      if (si && si.user) S.user = si.user; // don't wait for the auth event — load the profile for this account now
      await window.__loadMe(); toast(t('Signed in'));
      if (S.profile && S.profile.role === 'provider' && !sessionStorage.getItem('servify_after_auth')) {
        const { data: kv } = await db.from('provider_verifications').select('id').eq('user_id', S.user.id).limit(1);
        if (!kv || !kv.length) { go('/verify', true); return; }
      }
      afterAuth();
    });
  }
  draw();
}
function sentScreen(title, body, em) {
  if (em) sessionStorage.setItem('servify_last_email', em);
  return `<div class="auth"><button class="icon-btn" id="sentback" aria-label="${esc(t('Back'))}">${icon('back')}</button>
    <div style="text-align:center;padding-top:40px"><div style="font-size:72px">📬</div><h1>${esc(title)}</h1><p class="sub">${esc(body)}</p>
    ${em ? `<button class="btn block" id="resend">${esc(t('Resend email'))}</button>` : ''}
    <button class="btn primary block" id="tosignin" style="margin-top:10px">${esc(t('Back to sign in'))}</button>
    <p class="fine">${esc(t('Can’t find it? Check your Spam or Promotions folder.'))}</p></div></div>`;
}

export function resetPassword() {
  mount(`<div class="auth"><h1>${esc(t('Set a new password'))}</h1><p class="sub">${esc(t('Choose a password you don’t use anywhere else.'))}</p>
    <form id="f"><div class="field"><label for="pw">${esc(t('New password'))}</label><input class="input" id="pw" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></div>
    <div class="field"><label for="pw2">${esc(t('Confirm new password'))}</label><input class="input" id="pw2" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></div>
    <div class="err" id="ferr" role="alert"></div><button class="btn primary block" id="go">${esc(t('Save password'))}</button></form></div>`);
  $('#f').addEventListener('submit', (e) => {
    e.preventDefault(); const err = $('#ferr'); const p = $('#pw').value;
    if (!S.user) { err.textContent = t('This reset link has expired. Request a new one.'); return; }
    if (!pwOk(p)) { err.textContent = t('Use at least 8 characters with a capital letter, a small letter and a number.'); return; }
    if (p !== $('#pw2').value) { err.textContent = t('Passwords don’t match.'); return; }
    busy($('#go'), async () => { const { error } = await db.auth.updateUser({ password: p }); if (error) { err.textContent = friendlyError(error); return; } toast(t('Password updated')); go('/', true); });
  });
}
