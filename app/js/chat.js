// Chats list, chat thread (realtime), notifications
import { db, S, t, esc, icon, money, ago, clock, dayLabel, mount, tabs, header, go, toast, optionsSheet, confirmSheet, sheet, busy, photoUrl, catEmoji, avatar, friendlyError, addCleanup, $, initials } from './core.js';
import { blockUser } from './browse.js';

export async function chats() {
  mount(`<div class="screen">${header(t('Chats'), { backBtn: false, right: `<a class="icon-btn" href="#/notifications" aria-label="${esc(t('Notifications'))}">${icon('bell')}<span class="dot" data-badge="notifs" ${S.unreadNotifs ? '' : 'hidden'}>${S.unreadNotifs}</span></a>` })}
    <div class="chips" style="padding-top:4px" id="ctabs"><button class="chip on" data-f="all">${esc(t('All'))}</button><button class="chip" data-f="customer">${esc(t('Buying'))}</button>${S.profile && S.profile.role === 'provider' ? `<button class="chip" data-f="provider">${esc(t('My customers'))}</button>` : ''}<button class="chip" data-f="unread">${esc(t('Unread'))}</button></div>
    <div id="cl" style="margin-top:6px">${Array.from({ length: 5 }, () => '<div class="conv"><div class="thumb sk"></div><div class="tx"><div class="sk" style="height:14px;width:50%;margin-bottom:6px"></div><div class="sk" style="height:12px;width:80%"></div></div></div>').join('')}</div>
  </div>${tabs('chats')}`);
  let filter = 'all', rows = [];
  const draw = () => {
    const list = rows.filter((c) => filter === 'all' || (filter === 'unread' ? c.unread > 0 : c.role === filter));
    $('#cl').innerHTML = list.length ? list.map((c) => `<a class="conv ${c.unread ? 'unread' : ''}" href="#/chat/${esc(c.id)}">
      <span class="thumb">${c.listing_photo ? `<img src="${esc(photoUrl(c.listing_photo))}" alt="" loading="lazy">` : esc(initials(c.other_name))}</span>
      <span class="tx"><span class="top"><span class="n">${esc(c.other_name)}${c.other_verified ? ` <span style="color:var(--green)">${icon('shield', 'sm')}</span>` : ''}</span><span class="time">${esc(ago(c.last_message_at))}</span></span>
        <span class="lt">${esc(c.listing_title || t('Listing removed'))}</span>
        <span class="last"><span style="overflow:hidden;text-overflow:ellipsis">${c.blocked ? esc(t('Blocked')) : esc((c.last_sender_id === (S.user && S.user.id) ? t('You: ') : '') + (c.last_message || t('Say hello 👋')))}</span>${c.unread ? `<span class="unread-n">${c.unread}</span>` : ''}</span></span></a>`).join('')
      : `<div class="empty"><div class="em">💬</div><h3>${esc(filter === 'unread' ? t('All caught up') : t('No chats yet'))}</h3><p>${esc(t('When you message a provider, your conversation shows up here.'))}</p>${filter === 'all' ? `<a class="btn primary" href="#/explore">${esc(t('Find a service'))}</a>` : ''}</div>`;
  };
  $('#ctabs').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; document.querySelectorAll('#ctabs .chip').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
  const load = async () => {
    const { data, error } = await db.rpc('my_conversations');
    if (error) { $('#cl').innerHTML = `<div class="empty"><h3>${esc(t('Couldn’t load chats'))}</h3><p>${esc(friendlyError(error))}</p><button class="btn" data-reload>${esc(t('Try again'))}</button></div>`; return; }
    rows = data || []; draw(); window.__refreshBadges && window.__refreshBadges();
  };
  await load();
  const ch = db.channel('chatlist-' + Date.now()).on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => load()).subscribe();
  addCleanup(() => db.removeChannel(ch));
}

export async function thread({ id }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return go('/chats', true);
  const { data: convs } = await db.rpc('my_conversations');
  const c = (convs || []).find((x) => x.id === id);
  if (!c) {
    // could be hidden — fetch directly
    const { data: raw } = await db.from('conversations').select('id').eq('id', id).maybeSingle();
    if (!raw) { mount(`<div class="screen no-tabs">${header(t('Chat'))}<div class="empty"><div class="em">🫥</div><h3>${esc(t('Chat not found'))}</h3><a class="btn primary" href="#/chats">${esc(t('Back to chats'))}</a></div></div>`); return; }
  }
  const conv = c || { id, other_name: t('Chat'), listing_title: '', role: 'customer' };
  const { data: lst } = conv.listing_id ? await db.from('listings').select('id,title,price,photos,category,status').eq('id', conv.listing_id).maybeSingle() : { data: null };
  mount(`<div class="chat-screen">
    <header class="head line"><button class="icon-btn" data-back="/chats" aria-label="${esc(t('Back'))}">${icon('back')}</button>
      <span style="display:flex;gap:10px;align-items:center;flex:1;min-width:0">${avatar(conv.other_name, conv.other_avatar, 'sm')}<span style="min-width:0"><span style="font-weight:700;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(conv.other_name)}</span><span style="font-size:12px;color:var(--muted)">${esc(conv.role === 'provider' ? t('Customer') : conv.other_verified ? t('IC-verified provider') : t('Provider'))}</span></span></span>
      <button class="icon-btn" id="cmore" aria-label="${esc(t('More'))}">${icon('more')}</button></header>
    ${lst ? `<a class="chat-listing" href="#/listing/${esc(lst.id)}"><span class="thumb">${(lst.photos || [])[0] ? `<img src="${esc(photoUrl(lst.photos[0]))}" alt="">` : catEmoji(lst.category)}</span><span style="min-width:0;flex:1"><span class="t" style="display:block">${esc(lst.title)}</span><span class="p">${esc(money(lst.price))}${lst.status !== 'active' ? ' · ' + esc(t('no longer available')) : ''}</span></span>${icon('chev', 'sm')}</a>` : ''}
    <div class="msgs" id="msgs"><div class="bub sys">${icon('shield', 'sm')} ${esc(t('For your safety, keep chats on Servify. Links and emails are blocked. Never pay before you’re sure.'))}</div></div>
    ${conv.blocked ? `<div class="banner bad" style="margin:0;border-radius:0">${esc(t('You blocked this person.'))} <button class="link" id="unblock">${esc(t('Unblock'))}</button></div>` : `
    <div class="quick" id="quick">${(conv.role === 'provider' ? ['Hi! Yes, I’m available.', 'Can you share your location?', 'What date and time works for you?', 'Sorry, I’m fully booked.'] : ['Hi, are you available?', 'How much would it cost?', 'Which areas do you cover?', 'Can you come this weekend?']).map((q) => `<button>${esc(t(q))}</button>`).join('')}</div>
    <div class="composer"><label class="sr" for="mbox">${esc(t('Message'))}</label><textarea id="mbox" rows="1" maxlength="2000" placeholder="${esc(t('Type a message'))}"></textarea><button class="send" id="send" disabled aria-label="${esc(t('Send'))}">${icon('send')}</button></div>`}
  </div>`);
  const box = $('#msgs'); const me = S.user.id;
  let msgs = []; const seen = new Set();
  const atBottom = () => box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  const drawAll = () => {
    let html = `<div class="bub sys">${icon('shield', 'sm')} ${esc(t('For your safety, keep chats on Servify. Links and emails are blocked. Never pay before you’re sure.'))}</div>`, lastDay = '';
    for (const m of msgs) {
      const d = dayLabel(m.created_at); if (d !== lastDay) { html += `<div class="day">${esc(d)}</div>`; lastDay = d; }
      html += bubble(m);
      if (m.sender_id !== me && conv.role === 'customer' && /(deposit|transfer|bank|maybank|cimb|rhb|public ?bank|duitnow|tng|touch ?n ?go|bayar dulu|bayar deposit|akaun|pendahuluan)/i.test(m.body) && !m._warned) html += `<div class="bub sys">${icon('shield', 'sm')} ${esc(t('Asked to pay? Only pay once you trust the provider, never to a personal account for a “booking fee”. Check the account on Semak Mule (PDRM) first.'))}</div>`;
    }
    box.innerHTML = html; box.scrollTop = box.scrollHeight;
  };
  const bubble = (m) => m.kind === 'system' ? `<div class="bub sys">${esc(m.body)}</div>` : `<div class="bub ${m.sender_id === me ? 'me' : 'them'} ${m._state || ''}" data-mid="${esc(m.id)}">${esc(m.body)}<span class="tm">${m._state === 'pending' ? '…' : m._state === 'failed' ? '!' : esc(clock(m.created_at))}</span></div>`;
  const { data, error } = await db.from('messages').select('id,sender_id,body,kind,created_at').eq('conversation_id', id).order('created_at', { ascending: true }).limit(500);
  if (error) { toast(friendlyError(error), true); }
  msgs = data || []; msgs.forEach((m) => seen.add(m.id)); drawAll();
  db.rpc('mark_conversation_read', { p_conv: id }).then(() => window.__refreshBadges && window.__refreshBadges());
  // realtime
  const ch = db.channel('conv-' + id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + id }, (p) => {
    const m = p.new; if (seen.has(m.id)) return; seen.add(m.id);
    // replace my optimistic copy
    const pend = msgs.findIndex((x) => x._state === 'pending' && x.sender_id === m.sender_id && x.body === m.body);
    if (pend > -1) msgs.splice(pend, 1, m); else msgs.push(m);
    const stick = atBottom() || m.sender_id === me; drawAll(); if (!stick) box.scrollTop = box.scrollHeight;
    if (m.sender_id !== me) db.rpc('mark_conversation_read', { p_conv: id });
  }).subscribe();
  addCleanup(() => db.removeChannel(ch));

  const cm = $('#cmore');
  cm.onclick = async () => {
    const v = await optionsSheet('', [
      ...(lst ? [{ v: 'listing', label: t('View listing'), icon: 'bag' }] : []),
      ...(conv.role === 'customer' && conv.other_id ? [{ v: 'provider', label: t('View provider profile'), icon: 'store' }] : []),
      ...(conv.role === 'customer' && lst ? [{ v: 'review', label: t('Rate this provider'), icon: 'star' }] : []),
      { v: 'report', label: t('Report this chat'), icon: 'flag', danger: true },
      conv.blocked ? { v: 'unblock', label: t('Unblock'), icon: 'block' } : { v: 'block', label: t('Block'), icon: 'block', danger: true },
      { v: 'hide', label: t('Delete chat'), icon: 'trash', danger: true },
    ]);
    if (v === 'listing') go('/listing/' + lst.id);
    if (v === 'provider') go('/provider/' + conv.other_id);
    if (v === 'review') go('/listing/' + lst.id + '?review=1');
    if (v === 'block' && (await blockUser(conv.other_id, conv.other_name))) thread({ id });
    if (v === 'unblock') unblock();
    if (v === 'hide' && (await confirmSheet(t('Delete this chat?'), t('It’s removed from your list. If they message again, it will come back.'), t('Delete'), true))) { await db.rpc('hide_conversation', { p_conv: id }); go('/chats', true); }
    if (v === 'report') reportChat(conv, lst);
  };
  async function unblock() { await db.from('user_blocks').delete().eq('blocker_id', me).eq('blocked_id', conv.other_id); toast(t('Unblocked')); thread({ id }); }
  const ub = $('#unblock'); if (ub) ub.onclick = unblock;
  const ta = $('#mbox'); if (!ta) return;
  const send = $('#send');
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; send.disabled = !ta.value.trim(); };
  ta.addEventListener('input', grow);
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); doSend(); } });
  $('#quick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; ta.value = b.textContent; grow(); ta.focus(); });
  send.onclick = doSend;
  async function doSend() {
    const body = ta.value.trim(); if (!body) return;
    if (/(https?:\/\/|www\.)/i.test(body) && !/servifymy\.com/i.test(body)) { toast(t('For your safety, links and email addresses can’t be sent in chat. Phone numbers are fine.'), true); return; }
    ta.value = ''; grow();
    const tmp = { id: 'tmp-' + Date.now(), sender_id: me, body, kind: 'text', created_at: new Date().toISOString(), _state: 'pending' };
    msgs.push(tmp); drawAll();
    const { data: ins, error: e } = await db.from('messages').insert({ conversation_id: id, body }).select('id,sender_id,body,kind,created_at').single();
    const i = msgs.indexOf(tmp);
    if (e) {
      if (i > -1) msgs[i] = { ...tmp, _state: 'failed' }; drawAll();
      toast(friendlyError(e), true); ta.value = body; grow(); return;
    }
    if (seen.has(ins.id)) { if (i > -1) msgs.splice(i, 1); } else { seen.add(ins.id); if (i > -1) msgs[i] = ins; }
    drawAll();
  }
}
async function reportChat(conv, lst) {
  const v = await sheet(`<h2>${esc(t('Report this chat'))}</h2><p class="sub">${esc(t('Tell us what happened. Our team can read this conversation to investigate.'))}</p>
    <div class="field"><label for="rcd">${esc(t('What happened?'))}</label><textarea class="input" id="rcd" maxlength="1500" placeholder="${esc(t('e.g. asked me to pay a deposit to a personal account, then stopped replying'))}"></textarea></div>
    <label class="check" style="margin-bottom:12px"><input type="checkbox" id="rcb" checked> ${esc(t('Also block this person'))}</label>
    <div class="btns"><button class="btn" data-close>${esc(t('Cancel'))}</button><button class="btn primary" id="rcs">${esc(t('Send report'))}</button></div>`, {
    onOpen: (el, close) => { el.querySelector('#rcs').onclick = (e) => busy(e.currentTarget, async () => {
      const d = el.querySelector('#rcd').value.trim();
      if (d.length < 10) { toast(t('Please describe what happened (at least 10 characters).'), true); return; }
      const { error } = await db.from('support_tickets').insert({ topic: conv.role === 'customer' ? 'problem_with_provider' : 'safety', subject: 'Chat report: ' + (conv.other_name || '').slice(0, 60), message: `${d}\n\n[conversation ${conv.id}${lst ? ' · listing ' + lst.id : ''} · reported user ${conv.other_id}]`, listing_id: lst ? lst.id : null });
      if (error) { toast(friendlyError(error), true); return; }
      if (el.querySelector('#rcb').checked && conv.other_id) await db.from('user_blocks').insert({ blocker_id: S.user.id, blocked_id: conv.other_id }).then(() => {}, () => {});
      close('ok');
    }); },
  });
  if (v === 'ok') { toast(t('Report sent. We’ll look into it within 24 hours.')); go('/chats', true); }
}

/* ───────── Notifications ───────── */
const NIC = { message: '💬', enquiry: '📩', listing: '📋', kyc: '🛡️', review: '⭐', support: '🛟' };
export async function notifications() {
  mount(`<div class="screen no-tabs">${header(t('Notifications'), { right: `<button class="link" id="readall" style="padding:0 12px">${esc(t('Mark all read'))}</button>` })}<div id="nl"></div></div>`);
  const { data, error } = await db.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) { $('#nl').innerHTML = `<div class="empty"><h3>${esc(friendlyError(error))}</h3></div>`; return; }
  const list = data || [];
  const safeLink = (l) => (typeof l === 'string' && /^\/[a-z0-9/_-]*$/i.test(l) ? l : '/');
  $('#nl').innerHTML = list.length ? list.map((n) => `<a class="notif ${n.read_at ? '' : 'unread'}" href="#${esc(safeLink(n.link))}" data-nid="${esc(n.id)}"><span class="ic">${NIC[n.type] || '🔔'}</span><span style="flex:1;min-width:0"><span class="t" style="display:block">${esc(t(n.title))}</span>${n.body ? `<span class="d">${esc(t(n.body))}</span>` : ''}<span class="tm" style="display:block">${esc(ago(n.created_at))}</span></span>${n.read_at ? '' : '<span style="width:8px;height:8px;border-radius:4px;background:var(--accent);margin-top:6px"></span>'}</a>`).join('')
    : `<div class="empty"><div class="em">🔔</div><h3>${esc(t('No notifications'))}</h3><p>${esc(t('Messages, listing updates and replies from Servify will appear here.'))}</p></div>`;
  $('#nl').addEventListener('click', (e) => { const a = e.target.closest('[data-nid]'); if (a) db.rpc('mark_notifications_read', { p_ids: [a.dataset.nid] }).then(() => window.__refreshBadges && window.__refreshBadges()); });
  $('#readall').onclick = async () => { await db.rpc('mark_notifications_read', { p_ids: null }); window.__refreshBadges && window.__refreshBadges(); notifications(); };
}
