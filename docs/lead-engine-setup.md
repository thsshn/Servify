# Servify Lead Engine (staged)

This feature is developed on `feature/servify-lead-engine`. It is not deployed and does not send messages yet.

## What is included
- `supabase/migrations/202612280001_servify_lead_engine.sql`: private lead and outreach-event tables, admin-only RLS.
- `supabase/functions/lead-engine/index.ts`: server-side discovery worker and a tightly gated email sender.
- Discovery currently searches for service businesses around Ipoh, Malaysia using Serper's Google Search API. It records public result titles, snippets and URLs and deduplicates by normalized business name, city and platform.

## Before deployment
1. Review and apply the SQL migration to the Servify Supabase project.
2. Configure Supabase Edge Function secrets:
   - `SERPER_API_KEY` — search provider key.
   - `LEAD_ENGINE_SECRET` — long random secret for scheduled internal calls.
   - `RESEND_API_KEY` — existing Resend account key.
   - `LEAD_OUTREACH_ENABLED` — leave unset / false during testing.
   - `LEAD_CITY` — optional; defaults to Ipoh.
   - `LEAD_EMAIL_FROM` — optional verified sender; defaults to Servify's existing sender.
3. Deploy the Edge Function with JWT verification enabled. Admin requests use the signed-in admin session. Scheduled requests use the separate `x-lead-engine-secret` header.
4. Test discovery, deduplication, admin-only reads, and suppression handling before adding a schedule.
5. Build the admin dashboard view and webhook/reply processing before enabling sending.

## Important limitations / safeguards
- This is not a scraper of private accounts or a social-DM bot. Platform profile URLs are discovery evidence only; the worker does not log into or message Facebook, Threads, TikTok, Instagram or LinkedIn.
- The current discovery implementation stores search-result evidence only. It does not yet verify a business's email from its official site; an email must be checked and added by an admin before a prospect can be qualified.
- Sending is disabled unless `LEAD_OUTREACH_ENABLED=true`, and the worker only selects records in `qualified` state with a public email and no prior send or opt-out.
- Reply classification, bounce webhooks, unsubscribe ingestion, follow-up scheduling, and a dashboard UI are not yet implemented. Do not enable bulk sending until these are complete and applicable Malaysian privacy / direct-marketing requirements have been reviewed.
- Keep all service-role keys and search/email provider secrets in Supabase secrets, never in browser code.
- The existing Servify database already has scheduled Supabase Cron jobs and an existing `servify-robot` function. Avoid creating overlapping schedules; add a lead-engine schedule only after checking the final deployment and run cadence.
