// Billing endpoint intentionally stays in free-beta mode.
// Checkout and auto-renew resume are blocked until provider billing is explicitly launched.
// A signed-in provider can still cancel an old auto-renew flag.
// Payment callbacks remain deployed to reconcile any legacy bill already created.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SITE_URL = Deno.env.get('SITE_URL') || 'https://servifymy.com';
const STRIPE_KEY = Deno.env.get('STRIPE_SECRET_KEY') || '';
const STRIPE_PRICE = Deno.env.get('STRIPE_PRICE_ID') || '';
const ONLINE = false; // Do not start or resume paid subscriptions during beta.
const PRICE_LABEL = 'Free during beta';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

async function stripe(path: string, params: Record<string, string> = {}, method = 'POST') {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${STRIPE_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
    body: method === 'GET' ? undefined : new URLSearchParams(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`stripe ${path}: ${data?.error?.message || res.status}`);
  return data;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { action } = await req.json().catch(() => ({ action: '' }));
  try {
    if (action === 'reminders') return json({ ok: true, disabled: true, beta_free: true, sent: 0 });

    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: 'Please sign in again.' }, 401);
    const { data: p } = await admin.from('profiles')
      .select('id, role, banned, full_name, subscription_status, trial_started_at, first_live_at, current_period_end, auto_renew, billing_gateway, gateway_customer_id, gateway_subscription_id')
      .eq('id', user.id).single();
    if (!p) return json({ error: 'No profile' }, 404);
    if (p.role !== 'provider') return json({ error: 'Only service providers have a plan.' }, 403);
    if (p.banned) return json({ error: 'This account is suspended.' }, 403);

    const inTrial = p.subscription_status === 'trial' || p.subscription_status === 'pending_payment';
    const trialNotStarted = inTrial && !p.first_live_at;
    const trialEnd = !trialNotStarted && p.trial_started_at ? new Date(new Date(p.trial_started_at).getTime() + 30 * 86400000).toISOString() : null;

    if (action === 'status') {
      return json({
        status: p.subscription_status, trial_end: trialEnd, trial_not_started: trialNotStarted,
        current_period_end: p.current_period_end,
        auto_renew: !!p.gateway_subscription_id && p.auto_renew, gateway: p.billing_gateway, has_card: !!p.gateway_subscription_id, beta_free: true,
        online_available: ONLINE, price: PRICE_LABEL,
      });
    }

    if (action === 'start') {
      if (!ONLINE) return json({ available: false, beta_free: true, error: 'Provider billing is unavailable during the free beta.' }, 409);
      if (trialNotStarted) return json({ error: 'Your free trial starts when your first listing goes live. You can set up auto-renew after that.' }, 409);
      if (p.gateway_subscription_id) return json({ error: 'You already have auto-renew set up. Use "Manage card" to change it.' }, 409);
      // First charge happens when the free trial or the already-paid month ends, never twice.
      const paidUntil = [trialEnd && p.subscription_status !== 'active' ? trialEnd : null,
                         p.subscription_status === 'active' ? p.current_period_end : null]
        .filter(Boolean).map((d) => new Date(d as string).getTime()).sort().pop();
      const params: Record<string, string> = {
        mode: 'subscription',
        'line_items[0][price]': STRIPE_PRICE, 'line_items[0][quantity]': '1',
        client_reference_id: user.id,
        'subscription_data[metadata][uid]': user.id,
        'metadata[uid]': user.id,
        success_url: `${SITE_URL}/dashboard.html?billing=success`,
        cancel_url: `${SITE_URL}/dashboard.html?billing=cancelled`,
        'consent_collection[terms_of_service]': 'required',
        'custom_text[terms_of_service_acceptance][message]': `Renews automatically at ${PRICE_LABEL} until you turn off auto-renew in your Servify dashboard. [Terms](${SITE_URL}/terms.html)`,
      };
      if (p.gateway_customer_id) params.customer = p.gateway_customer_id; else params.customer_email = user.email || '';
      // Stripe needs the trial end at least 48h ahead
      if (paidUntil && paidUntil > Date.now() + 49 * 3600000) params['subscription_data[trial_end]'] = String(Math.floor(paidUntil / 1000));
      const s = await stripe('checkout/sessions', params);
      return json({ url: s.url });
    }

    if (action === 'cancel' || action === 'resume') {
      const on = action === 'resume';
      if (on && !ONLINE) return json({ error: 'Auto-renew is unavailable during the free beta.', beta_free: true }, 409);
      if (p.gateway_subscription_id && ONLINE) {
        await stripe(`subscriptions/${p.gateway_subscription_id}`, { cancel_at_period_end: on ? 'false' : 'true' });
      }
      await admin.from('profiles').update({ auto_renew: on }).eq('id', user.id);
      await admin.from('admin_actions').insert({ admin_id: user.id, action: on ? 'auto_renew_on' : 'auto_renew_off', target_table: 'profiles', target_id: user.id, details: {} });
      return json({ ok: true, auto_renew: on, current_period_end: p.current_period_end });
    }

    if (action === 'manage') {
      if (!ONLINE || !p.gateway_customer_id) return json({ error: 'No card on file yet.' }, 400);
      const s = await stripe('billing_portal/sessions', { customer: p.gateway_customer_id, return_url: `${SITE_URL}/dashboard.html` });
      return json({ url: s.url });
    }
    return json({ error: 'unknown action' }, 400);
  } catch (e) {
    console.error('billing', action, e);
    return json({ error: 'Something went wrong. Please try again.' }, 500);
  }
});

