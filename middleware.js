// Vercel Routing Middleware — WhatsApp / Facebook / Telegram link previews for provider pages.
// Only runs for /provider-profile.html, and only changes the response for link-preview bots
// (normal visitors and search engines get the normal page unchanged).
export const config = { matcher: ['/provider-profile.html'] };

const SUPABASE_URL = 'https://cdxxltgowjlfbhcqjqkr.supabase.co';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNkeHhsdGdvd2psZmJoY3FqcWtyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY1MDU3OTQsImV4cCI6MjA5MjA4MTc5NH0.WCyz_pEqI0a_NHCYyIY_eF6YCj-4PKmQQUTc4i5vWF4'; // public anon key (same as in the website)
const PREVIEW_BOTS = /(facebookexternalhit|facebookcatalog|WhatsApp|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|Pinterest|SkypeUriPreview|redditbot|Embedly)/i;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default async function middleware(request) {
  try {
    if (!PREVIEW_BOTS.test(request.headers.get('user-agent') || '')) return;
    const url = new URL(request.url);
    const id = url.searchParams.get('id') || '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return;
    const h = { apikey: ANON, Authorization: 'Bearer ' + ANON };
    const r = await fetch(`${SUPABASE_URL}/rest/v1/listings?id=eq.${id}&status=eq.active&select=title,description,price,location,provider_name,user_id`, { headers: h });
    const rows = r.ok ? await r.json() : [];
    const l = rows && rows[0];
    if (!l) return;
    let image = 'https://servifymy.com/icon-512.png';
    try {
      const p = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_public_provider_profile`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_id: l.user_id }) });
      const prof = p.ok ? await p.json() : null;
      const img = prof && (prof.cover_url || prof.avatar_url);
      if (img && /^https:\/\//.test(img)) image = img;
    } catch (e) {}
    const name = String(l.provider_name || 'Servify provider').replace(/^\[DEMO\]\s*/i, '');
    const price = l.price ? `From RM ${Number(l.price).toLocaleString('en-MY')}` : '';
    const title = `${l.title} — ${name}`.slice(0, 90);
    const desc = [price, l.location, String(l.description || '').slice(0, 150)].filter(Boolean).join(' · ');
    const page = url.toString();
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>${esc(title)} | Servify</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Servify">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}"><meta property="og:url" content="${esc(page)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(image)}">
</head><body><h1>${esc(title)}</h1><p>${esc(desc)}</p><a href="${esc(page)}">View on Servify</a></body></html>`;
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } });
  } catch (e) {
    return; // never break the page
  }
}
