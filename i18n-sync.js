/* Keeps a signed-in user's language choice on their Servify account (profiles.language),
 * so it follows them to every device. Needs i18n.js and the page's Supabase client `db`. */
(function () {
  'use strict';
  function client() { try { return (typeof db !== 'undefined') ? db : null; } catch (e) { return null; } }
  var uid = null, applying = false;

  async function init() {
    var c = client(); if (!c || !window.servifySetLang) return;
    try {
      var s = await c.auth.getSession();
      var session = s && s.data && s.data.session; if (!session) return;
      uid = session.user.id;
      var r = await c.from('profiles').select('language').eq('id', uid).maybeSingle();
      var saved = r && r.data && r.data.language;
      if (saved && saved !== window.servifyLang() && (window.SERVIFY_LANGS || ['en','ms']).indexOf(saved) !== -1) { applying = true; window.servifySetLang(saved); applying = false; }
      else if (!saved && window.servifyLang() !== 'en') { await c.from('profiles').update({ language: window.servifyLang() }).eq('id', uid); }
    } catch (e) { /* language sync is best-effort */ }
  }

  window.addEventListener('servify:lang', async function (e) {
    if (applying || !uid) return;
    var c = client(); if (!c) return;
    try {
      var res = await c.from('profiles').update({ language: e.detail }).eq('id', uid);
      var onSettings = document.getElementById('page-settings');
      if (!res.error && onSettings && onSettings.classList.contains('active') && typeof showToast === 'function') {
        showToast('success', window.t ? window.t('Language saved') : 'Language saved');
      }
    } catch (err) {}
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 400); });
  else setTimeout(init, 400);
})();
