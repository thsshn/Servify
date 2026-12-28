// Servify Lead Engine — discovery + controlled outreach worker.
// Required secrets: SERPER_API_KEY, RESEND_API_KEY, LEAD_ENGINE_SECRET.
// Optional: LEAD_OUTREACH_ENABLED (default false), LEAD_CITY (default Ipoh).
// Social-network DMs are deliberately not automated; only public business email is eligible.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://servifymy.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-lead-engine-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SITE = "https://servifymy.com";
const CITY = Deno.env.get("LEAD_CITY") || "Ipoh";
const CATEGORIES = ["aircond service", "home cleaning", "plumbing", "electrical repair", "pest control", "moving service", "tutoring", "landscaping", "carpet cleaning", "home renovation"];
const PLATFORMS = ["Facebook", "Instagram", "TikTok", "Threads", "LinkedIn", "Website"];

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const clean = (v: unknown, max = 500) => String(v ?? "").replace(/[<>\u0000-\u001f]/g, " ").trim().slice(0, max);
const normalize = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  const secret = Deno.env.get("LEAD_ENGINE_SECRET");
  const internal = !!secret && req.headers.get("x-lead-engine-secret") === secret;
  let admin = false;
  let actorId: string | null = null;
  if (!internal) {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user }, error } = await userClient.auth.getUser(token);
    if (error || !user) return json({ error: "Unauthorized" }, 401);
    actorId = user.id;
    const { data: allowed } = await userClient.rpc("is_admin");
    admin = allowed === true;
    if (!admin) return json({ error: "Forbidden" }, 403);
  }

  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "discover") return json(await discover(actorId));
    if (body.action === "send-approved") {
      if (!admin) return json({ error: "Admin session required for outreach" }, 403);
      return json(await sendApproved());
    }
    if (body.action === "status") return json(await status());
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("lead-engine", error);
    return json({ error: "Lead engine operation failed" }, 500);
  }
});

async function search(query: string) {
  const key = Deno.env.get("SERPER_API_KEY");
  if (!key) throw new Error("SERPER_API_KEY is not configured");
  const response = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: { "X-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify({ q: query, gl: "my", hl: "en", num: 10 }),
  });
  if (!response.ok) throw new Error(`Search provider returned ${response.status}`);
  return await response.json();
}

function platformOf(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  if (host.includes("facebook.com")) return "Facebook";
  if (host.includes("instagram.com")) return "Instagram";
  if (host.includes("tiktok.com")) return "TikTok";
  if (host.includes("threads.net")) return "Threads";
  if (host.includes("linkedin.com")) return "LinkedIn";
  return "Website";
}

async function discover(actorId: string | null) {
  const { data: run, error: runError } = await db.from("lead_engine_runs").insert({ action: "discover", city: CITY, status: "running", actor_id: actorId }).select("id").single();
  if (runError) throw runError;
  const found: any[] = [];
  const errors: string[] = [];
  for (const category of CATEGORIES) {
    const query = `${category} ${CITY} Perak Malaysia business`;
    try {
      const result = await search(query);
      for (const item of (result.organic || []).slice(0, 8)) {
        const url = clean(item.link, 1000);
        if (!/^https:\/\//i.test(url)) continue;
        const title = clean(item.title, 180);
        const snippet = clean(item.snippet, 500);
        const businessName = title.split(/[|–—-]/)[0].trim();
        if (businessName.length < 3) continue;
        found.push({
          business_name: businessName,
          normalized_name: normalize(businessName),
          city: CITY,
          state: "Perak",
          category,
          platform: platformOf(url),
          profile_url: url,
          source_query: query,
          source_title: title,
          source_snippet: snippet,
          evidence_url: url,
        });
      }
    } catch (e) {
      errors.push(`${category}: ${String(e).slice(0, 140)}`);
    }
  }

  let inserted = 0, updated = 0, skipped = 0;
  for (const lead of found) {
    const { data: existing } = await db.from("lead_prospects")
      .select("id, last_seen_at")
      .eq("normalized_name", lead.normalized_name)
      .eq("city", lead.city)
      .eq("platform", lead.platform)
      .maybeSingle();
    if (existing) {
      const { error } = await db.from("lead_prospects")
        .update({ last_seen_at: new Date().toISOString(), source_snippet: lead.source_snippet, evidence_url: lead.evidence_url })
        .eq("id", existing.id);
      if (error) skipped++; else updated++;
    } else {
      const { error } = await db.from("lead_prospects").insert(lead);
      if (error) skipped++; else inserted++;
    }
  }
  const status = errors.length === CATEGORIES.length ? "failed" : "completed";
  const errorSummary = errors.length ? errors.join(" | ").slice(0, 2000) : null;
  await db.from("lead_engine_runs").update({ status, found_count: found.length, inserted_count: inserted, updated_count: updated, skipped_count: skipped, error_summary: errorSummary, completed_at: new Date().toISOString() }).eq("id", run.id);
  return { run_id: run.id, city: CITY, found: found.length, inserted, updated, skipped, errors };
}

async function status() {
  const { data, error } = await db.from("lead_prospects").select("status", { count: "exact", head: true });
  if (error) throw error;
  const { data: rows, error: rowsError } = await db.from("lead_prospects").select("status");
  if (rowsError) throw rowsError;
  const counts: Record<string, number> = {};
  for (const row of rows || []) counts[row.status] = (counts[row.status] || 0) + 1;
  return { city: CITY, total: data ? undefined : 0, counts, outreach_enabled: Deno.env.get("LEAD_OUTREACH_ENABLED") === "true" };
}

async function sendApproved() {
  if (Deno.env.get("LEAD_OUTREACH_ENABLED") !== "true") {
    return { sent: 0, disabled: true, reason: "Set LEAD_OUTREACH_ENABLED=true only after reviewing legal basis, consent, and sender configuration." };
  }
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured");
  // Deliberately restrict sending to leads explicitly marked qualified by an admin,
  // with a verified business email, and no previous contact or opt-out.
  const { data: leads, error } = await db.from("lead_prospects")
    .select("*").eq("status", "qualified").not("public_email", "is", null)
    .is("outreach_sent_at", null).is("opted_out_at", null).limit(10);
  if (error) throw error;
  let sent = 0, failed = 0;
  for (const lead of leads || []) {
    const email = String(lead.public_email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { failed++; continue; }
    const message = `Hi ${lead.business_name},\n\nI’m reaching out from Servify, a Malaysian platform helping people discover local service providers. We came across your business while looking for ${lead.category || "local services"} in ${lead.city || CITY}.\n\nWould you be interested in having a free provider profile on Servify during our beta? You can learn more at ${SITE}/for-providers.html.\n\nIf this isn’t relevant, reply “no thanks” and we won’t contact you again.\n\nRegards,\nServify Team\n`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("LEAD_EMAIL_FROM") || "Servify <hello@servifymy.com>",
        to: [email],
        reply_to: "servify.my@gmail.com",
        subject: "Invite to join Servify — free provider profile",
        text: message,
        headers: { "List-Unsubscribe": "<mailto:servify.my@gmail.com?subject=unsubscribe>" },
      }),
    });
    if (!response.ok) { failed++; continue; }
    const receipt = await response.json().catch(() => ({}));
    await db.from("lead_prospects").update({
      status: "contacted", outreach_channel: "email", outreach_message: message,
      outreach_sent_at: new Date().toISOString(),
    }).eq("id", lead.id);
    await db.from("lead_outreach_events").insert({
      prospect_id: lead.id, channel: "email", event_type: "sent", message,
      provider_message_id: receipt.id || null,
    });
    sent++;
  }
  return { sent, failed, considered: leads?.length || 0 };
}
