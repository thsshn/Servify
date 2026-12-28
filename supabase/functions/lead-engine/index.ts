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
const AREAS = ["Perak", "Selangor"];
const CATEGORIES = ["aircond service", "home cleaning", "plumbing", "electrical repair", "pest control", "moving service", "tutoring", "landscaping", "carpet cleaning", "home renovation"];
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const clean = (v: unknown, max = 500) => String(v ?? "").replace(/[<>\u0000-\u001f]/g, " ").trim().slice(0, max);
const normalize = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  const secret = Deno.env.get("LEAD_ENGINE_SECRET");
  const internal = !!secret && req.headers.get("x-lead-engine-secret") === secret;
  let actorId: string | null = null;
  let admin = false;
  if (!internal) {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: { user }, error } = await userClient.auth.getUser(token);
    if (error || !user) return json({ error: "Unauthorized" }, 401);
    actorId = user.id;
    const { data: allowed, error: adminError } = await userClient.rpc("is_admin");
    if (adminError || allowed !== true) return json({ error: "Forbidden" }, 403);
    admin = true;
  }
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "discover") return json(await discover(actorId));
    if (body.action === "status") return json(await status());
    if (body.action === "send-approved") {
      if (!admin) return json({ error: "Admin session required" }, 403);
      return json({ sent: 0, disabled: true, reason: "Outreach sending is intentionally disabled pending separate legal, consent, and sender review." });
    }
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
    method: "POST", headers: { "X-API-KEY": key, "Content-Type": "application/json" },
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
  const { data: run, error: runError } = await db.from("lead_engine_runs")
    .insert({ action: "discover", city: "Perak + Selangor", status: "running", actor_id: actorId })
    .select("id").single();
  if (runError) throw runError;
  const found: any[] = [], errors: string[] = [];
  for (const area of AREAS) {
    for (const category of CATEGORIES) {
      const query = `${category} businesses ${area} Malaysia contact`;
      try {
        const result = await search(query);
        for (const item of (result.organic || []).slice(0, 8)) {
          const url = clean(item.link, 1000);
          try { if (new URL(url).protocol !== "https:") continue; } catch { continue; }
          const title = clean(item.title, 180);
          const snippet = clean(item.snippet, 500);
          const businessName = title.split(/[|–—-]/)[0].trim();
          if (businessName.length < 3) continue;
          found.push({
            business_name: businessName, normalized_name: normalize(businessName),
            city: area, state: area, category, platform: platformOf(url),
            profile_url: url, source_query: query, source_title: title,
            source_snippet: snippet, evidence_url: url,
          });
        }
      } catch (e) { errors.push(`${area} / ${category}: ${String(e).slice(0, 120)}`); }
    }
  }
  let inserted = 0, updated = 0, skipped = 0;
  for (const lead of found) {
    const { data: existing, error: lookupError } = await db.from("lead_prospects")
      .select("id,opted_out_at").eq("normalized_name", lead.normalized_name)
      .eq("city", lead.city).eq("platform", lead.platform).maybeSingle();
    if (lookupError) { skipped++; continue; }
    if (existing) {
      // Preserve every human decision and all suppression fields on rediscovery.
      const patch: Record<string, unknown> = { last_seen_at: new Date().toISOString(), source_snippet: lead.source_snippet, evidence_url: lead.evidence_url, source_title: lead.source_title, source_query: lead.source_query };
      const { error } = await db.from("lead_prospects").update(patch).eq("id", existing.id);
      if (error) skipped++; else updated++;
    } else {
      const { error } = await db.from("lead_prospects").insert(lead);
      if (error) skipped++; else inserted++;
    }
  }
  const status = errors.length === AREAS.length * CATEGORIES.length ? "failed" : "completed";
  const errorSummary = errors.length ? errors.join(" | ").slice(0, 2000) : null;
  await db.from("lead_engine_runs").update({
    status, found_count: found.length, inserted_count: inserted, updated_count: updated,
    skipped_count: skipped, error_summary: errorSummary, completed_at: new Date().toISOString(),
  }).eq("id", run.id);
  return { run_id: run.id, areas: AREAS, searches: AREAS.length * CATEGORIES.length, found: found.length, inserted, updated, skipped, errors };
}
async function status() {
  const { data: rows, error } = await db.from("lead_prospects").select("status,city");
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const row of rows || []) counts[row.status] = (counts[row.status] || 0) + 1;
  return { areas: AREAS, total: rows?.length || 0, counts, outreach_enabled: false };
}
