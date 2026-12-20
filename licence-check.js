/* Servify: licence / permit confirmation for regulated categories.
   Shows a required tick-box under any category picker when a regulated
   category is chosen, and blocks saving until it is ticked. */
(function () {
  var RULES = {
    Driver:   'Carrying passengers or goods for payment needs a licence from APAD (e.g. e-hailing / taxi / goods vehicle permit).',
    Moving:   'Moving goods for payment needs a goods vehicle (GDL) licence and permit from APAD / JPJ.',
    Childcare:'Running a childcare centre or taska needs registration with the Social Welfare Department (JKM).',
    Elderly:  'Running an elderly care centre needs registration with the Social Welfare Department (JKM).',
    Pest:     'Pest control work needs a pest control operator licence (Pesticides Board).',
    AirCon:   'Electrical / aircond wiring work needs an Energy Commission (Suruhanjaya Tenaga) competency.',
    Repair:   'Electrical, gas or plumbing work may need an Energy Commission / SPAN / local council registration.',
    Massage:  'Massage and spa premises need a local council licence. No adult services allowed.',
    Pets:     'Medical treatment of animals may only be done by a registered vet.',
    Catering: 'Food handlers need a food handler course and typhoid vaccination. Only claim "halal" with a JAKIM/JAIN certificate.',
    Tutoring: 'Tuition centres must be registered with the Ministry of Education (home tutors don\u2019t need this).'
  };
  var IDS = ['service-cat', 'new-cat', 'edit-cat', 'al-edit-category', 'su-cat', 'ca'];
  var ms = (document.documentElement.lang || '').indexOf('ms') === 0;
  var LABEL = ms ? 'Saya mengesahkan saya memiliki lesen / permit / pendaftaran yang diwajibkan oleh undang-undang untuk perkhidmatan ini, dan akan menunjukkannya kepada Servify jika diminta.'
                 : 'I confirm I hold any licence, permit or registration the law requires for this service, and will show it to Servify if asked.';

  function code(sel) {
    var v = sel.value || '';
    if (RULES[v]) return v;
    var t = (sel.options[sel.selectedIndex] || {}).text || '';
    for (var k in RULES) if (t.toLowerCase().indexOf(k.toLowerCase()) >= 0) return k;
    if (/driver|transport/i.test(t)) return 'Driver';
    if (/elderly/i.test(t)) return 'Elderly';
    if (/aircon/i.test(t)) return 'AirCon';
    if (/pest/i.test(t)) return 'Pest';
    if (/pet care/i.test(t)) return 'Pets';
    if (/repair/i.test(t)) return 'Repair';
    return '';
  }
  function update(sel) {
    var box = sel.__licBox;
    if (!box) {
      box = document.createElement('div');
      box.className = 'lic-box';
      box.style.cssText = 'margin:8px 0 4px;padding:10px 12px;border:1px solid #f6cdb8;background:#fff8f3;border-radius:10px;font-size:13px;line-height:1.45;color:#2C1A0E';
      box.innerHTML = '<div class="lic-why" style="margin-bottom:6px"></div><label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;font-weight:600"><input type="checkbox" class="lic-ok" style="margin-top:3px;flex:none"><span></span></label><div class="lic-err" style="display:none;color:#b42318;margin-top:6px;font-weight:600"></div>';
      box.querySelector('label span').textContent = LABEL;
      sel.parentNode.insertBefore(box, sel.nextSibling);
      sel.__licBox = box;
    }
    var c = code(sel);
    box.style.display = c ? '' : 'none';
    box.querySelector('.lic-why').textContent = c ? RULES[c] : '';
    if (!c) box.querySelector('.lic-ok').checked = false;
  }
  var ETT_IDS = ['service-cat', 'new-cat', 'edit-cat', 'ca'];
  var ETT_LABEL = ms ? 'Senarai saya menunjukkan cara menghubungi saya, kawasan operasi, harga penuh (termasuk caj tambahan seperti pengangkutan atau deposit), cara bayaran, terma pembatalan/bayaran balik dan anggaran masa kerja, seperti yang diwajibkan oleh Peraturan Urus Niaga Perdagangan Elektronik 2024.'
                     : 'My listing shows how to contact me, where I operate, the full price (including extra charges like transport or deposits), how I accept payment, my cancellation/refund terms and how long the job takes, as required by the E-commerce Regulations 2024.';
  function ettBox(sel) {
    if (sel.__ettBox || ETT_IDS.indexOf(sel.id) < 0) return;
    var box = document.createElement('div');
    box.className = 'lic-box ett-box';
    box.style.cssText = 'margin:8px 0 4px;padding:10px 12px;border:1px solid #e2ddd5;background:#fff;border-radius:10px;font-size:13px;line-height:1.45;color:#2C1A0E';
    box.innerHTML = '<label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;font-weight:600"><input type="checkbox" class="lic-ok" style="margin-top:3px;flex:none"><span></span></label><div class="lic-err" style="display:none;color:#b42318;margin-top:6px;font-weight:600"></div>';
    box.querySelector('label span').textContent = ETT_LABEL;
    var after = sel.__licBox || sel;
    after.parentNode.insertBefore(box, after.nextSibling);
    sel.__ettBox = box;
  }
  function hook(root) {
    IDS.forEach(function (id) {
      var sel = (root.getElementById ? root : document).getElementById(id);
      if (sel && sel.tagName === 'SELECT' && !sel.__licHooked) {
        sel.__licHooked = true;
        sel.addEventListener('change', function () { update(sel); });
        update(sel);
        ettBox(sel);
      }
    });
  }
  function blocked(target) {
    var scope = target.closest ? target.closest('form,.modal,[role="dialog"],.modal-content,.card,section,main') : null;
    if (!scope) return false;
    var boxes = scope.querySelectorAll('.lic-box');
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      if (b.style.display !== 'none' && b.offsetParent !== null && !b.querySelector('.lic-ok').checked) {
        var e = b.querySelector('.lic-err');
        e.textContent = ms ? 'Sila tandakan kotak ini untuk meneruskan.' : 'Please tick this box to continue.';
        e.style.display = '';
        b.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return true;
      }
    }
    return false;
  }
  document.addEventListener('submit', function (ev) { if (blocked(ev.target)) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('button,[type="submit"],.btn');
    if (!btn || btn.closest('.lic-box')) return;
    var txt = (btn.textContent || '').toLowerCase();
    if (!/(post|publish|submit|save|list|create|hantar|simpan|siar)/.test(txt) && btn.type !== 'submit') return;
    if (blocked(btn)) { ev.preventDefault(); ev.stopImmediatePropagation(); }
  }, true);
  document.addEventListener('change', function (ev) { if (ev.target.classList && ev.target.classList.contains('lic-ok')) { var e = ev.target.closest('.lic-box').querySelector('.lic-err'); e.style.display = 'none'; } }, true);
  function start() { hook(document); new MutationObserver(function () { hook(document); }).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
