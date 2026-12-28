// Servify Lead Engine v3 – finds real local businesses (Google Maps results via Serper Places)
// in Perak and Selangor that are not on Servify yet, so the team can invite them one by one.
// It never sends messages by itself.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://servifymy.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const TOWNS: Record<string, string[]> = {
  Perak: ["Ipoh", "Taiping", "Teluk Intan", "Sitiawan", "Kampar"],
  Selangor: ["Shah Alam", "Petaling Jaya", "Klang", "Subang Jaya", "Kajang"],
};
// [what we search for, Servify category]
const CATEGORIES: [string, string][] = [
  ["aircond service", "Aircond Services"], ["house cleaning service", "Cleaning"], ["plumber", "Home Repair"],
  ["electrician", "Home Repair"], ["pest control", "Pest Control"], ["catering", "Catering"],
  ["event management", "Event Management"], ["photographer", "Photography"], ["tuition centre", "Tutoring"],
  ["beauty salon", "Beauty & Wellness"], ["lorry moving service", "Moving & Delivery"], ["landscaping", "Landscaping"],
];

const clean = (v: unknown, max = 500) => String(v ?? "").replace(/[<>\u0000-\u001f]/g, " ").trim().slice(0, max);
const normalize = (v: string) => v.toLowerCase().normalize("NFKD").replace(/\b(sdn|bhd|enterprise|ent|services?|plt|trading)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const phoneKey = (p: string) => { let d = p.replace(/\D/g, ""); if (d.startsWith("0")) d = "6" + d; return d.length >= 10 ? d : ""; };
const searchKey = () => Deno.env.get("SERPER_" + "API_KEY");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  const body = await req.json().catch(() => ({}));
  let actorId: string | null = null;
  if (body.cron_token) {
    const { data: ok } = await db.rpc("lead_engine_cron_ok", { t: String(body.cron_token) });
    if (ok !== true) return json({ error: "Unauthorized" }, 401);
  } else {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: { user } } = await userClient.auth.getUser(token);
    if (!user) return json({ error: "Unauthorized" }, 401);
    const { data: allowed } = await userClient.rpc("is_admin");
    if (allowed !== true) return json({ error: "Forbidden" }, 403);
    actorId = user.id;
  }
  try {
    if (body.action === "discover") return json(await discover(actorId, body.state));
    if (body.action === "status") return json({ key_ready: !!searchKey(), outreach_auto: false, states: Object.keys(TOWNS) });
    if (body.action === "send-approved") return json({ sent: 0, disabled: true, reason: "Automatic sending is off. Invite businesses one by one from the admin console." });
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error("lead-engine", e);
    return json({ error: String((e as Error).message || e).slice(0, 200) }, 500);
  }
});

async function places(q: string) {
  const k = searchKey();
  if (!k) throw new Error("The Serper key (SERPER_API_KEY) is not set in Supabase Edge Function secrets");
  const r = await fetch("https://google.serper.dev/places", {
    method: "POST", headers: { ["X-API-" + "KEY"]: k, "Content-Type": "application/json" },
    body: JSON.stringify({ q, gl: "my", hl: "en" }),
  });
  if (!r.ok) throw new Error(`Serper returned ${r.status}${r.status === 403 || r.status === 401 ? " (check the API key)" : r.status === 400 ? " (out of credits?)" : ""}`);
  return (await r.json()).places || [];
}

async function discover(actorId: string | null, wanted?: string) {
  if (!searchKey()) throw new Error("The Serper key (SERPER_API_KEY) is not set in Supabase Edge Function secrets");
  let state = wanted && TOWNS[wanted] ? wanted : "";
  if (!state) {
    const { data: last } = await db.from("lead_engine_runs").select("city").eq("status", "completed").order("created_at", { ascending: false }).limit(1).maybeSingle();
    state = last?.city === "Perak" ? "Selangor" : "Perak";
  }
  const { data: run, error: runErr } = await db.from("lead_engine_runs").insert({ action: "discover", city: state, status: "running", actor_id: actorId }).select("id").single();
  if (runErr) throw runErr;

  const [{ data: provs }, { data: known }] = await Promise.all([
    db.from("providers").select("business_name,phone"),
    db.from("lead_prospects").select("id,normalized_name,city,public_phone,metadata,opted_out_at"),
  ]);
  const onServifyNames = new Set((provs || []).map((p: any) => normalize(p.business_name || "")).filter(Boolean));
  const onServifyPhones = new Set((provs || []).map((p: any) => phoneKey(p.phone || "")).filter(Boolean));
  const byCid = new Map<string, any>(), byPhone = new Map<string, any>(), byName = new Map<string, any>();
  for (const k of known || []) {
    if (k.metadata?.cid) byCid.set(String(k.metadata.cid), k);
    const pk = phoneKey(k.public_phone || ""); if (pk) byPhone.set(pk, k);
    byName.set(k.normalized_name + "|" + k.city, k);
  }

  const jobs: [string, string, string][] = [];
  for (const town of TOWNS[state]) for (const [term, cat] of CATEGORIES) jobs.push([`${term} ${town}`, town, cat]);
  const errors: string[] = [];
  let found = 0, inserted = 0, updated = 0, skipped = 0, onServify = 0, stop = false;
  const seen = new Set<string>();

  for (let i = 0; i < jobs.length && !stop; i += 6) {
    const batch = jobs.slice(i, i + 6);
    const results = await Promise.all(batch.map(([q]) => places(q).then((r) => ({ r }), (e) => ({ e: String(e.message || e) }))));
    for (let j = 0; j < batch.length; j++) {
      const [q, town, cat] = batch[j]; const res: any = results[j];
      if (res.e) { errors.push(`${q}: ${res.e}`); if (/API key|credits/.test(res.e)) stop = true; continue; }
      for (const p of res.r.slice(0, 10)) {
        const name = clean(p.title, 160); if (name.length < 3) continue;
        const cid = String(p.cid || ""), phone = clean(p.phoneNumber, 40), pk = phoneKey(phone), norm = normalize(name);
        const dupKey = cid || pk || norm + town; if (seen.has(dupKey)) continue; seen.add(dupKey); found++;
        if (onServifyNames.has(norm) || (pk && onServifyPhones.has(pk))) { onServify++; continue; }
        const mapsUrl = cid ? `https://www.google.com/maps?cid=${cid}` : `https://www.google.com/maps/search/${encodeURIComponent(name + " " + town)}`;
        const meta = { cid: cid || null, address: clean(p.address, 300), rating: p.rating ?? null, rating_count: p.ratingCount ?? null, maps_category: clean(p.category, 80), source: "serper_places" };
        const existing = (cid && byCid.get(cid)) || (pk && byPhone.get(pk)) || byName.get(norm + "|" + town);
        if (existing) {
          const { error } = await db.from("lead_prospects").update({ last_seen_at: new Date().toISOString(), metadata: { ...(existing.metadata || {}), ...meta }, ...(phone ? { public_phone: phone } : {}), ...(p.website ? { website_url: clean(p.website, 500) } : {}) }).eq("id", existing.id);
          error ? skipped++ : updated++;
          continue;
        }
        const row = {
          business_name: name, normalized_name: norm, city: town, state, category: cat, platform: "Google Maps",
          profile_url: mapsUrl, website_url: p.website ? clean(p.website, 500) : null, public_phone: phone || null,
          source_query: q, source_title: name, source_snippet: [meta.maps_category, meta.address, p.rating ? `${p.rating}★ (${p.ratingCount || 0} reviews)` : ""].filter(Boolean).join(" · "),
          evidence_url: mapsUrl, metadata: meta,
        };
        const { data: ins, error } = await db.from("lead_prospects").insert(row).select("id,normalized_name,city,public_phone,metadata").single();
        if (error) { skipped++; continue; }
        inserted++;
        if (cid) byCid.set(cid, ins); if (pk) byPhone.set(pk, ins); byName.set(norm + "|" + town, ins);
        await db.from("lead_outreach_events").insert({ prospect_id: ins.id, channel: "discovery", event_type: "discovered", details: { query: q } });
      }
    }
  }
  const status = errors.length >= jobs.length || (inserted + updated === 0 && errors.length) ? "failed" : "completed";
  await db.from("lead_engine_runs").update({
    status, found_count: found, inserted_count: inserted, updated_count: updated, skipped_count: skipped + onServify,
    error_summary: errors.length ? errors.slice(0, 15).join(" | ").slice(0, 2000) : null, completed_at: new Date().toISOString(),
  }).eq("id", run.id);
  return { run_id: run.id, state, searches: jobs.length, found, inserted, updated, already_on_servify: onServify, skipped, errors: errors.slice(0, 5) };
}
